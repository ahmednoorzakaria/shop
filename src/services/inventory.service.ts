import {
  InventoryTransactionType,
  NotificationType,
  StockDestination,
  type Prisma,
} from "@prisma/client";
import { db } from "@/lib/db";
import { generateSKU } from "@/lib/utils";
import { logActivity } from "./activity.service";
import type { GoodsInInput, GoodsOutInput, ShopTransferInput } from "@/lib/validations";

async function createInventoryTransaction(
  tx: Prisma.TransactionClient,
  data: {
    variantId: string;
    type: InventoryTransactionType;
    quantity: number;
    quantityBefore: number;
    quantityAfter: number;
    buyingPrice?: number;
    destination?: StockDestination;
    notes?: string;
    userId: string;
  }
) {
  return tx.inventoryTransaction.create({
    data: {
      variantId: data.variantId,
      type: data.type,
      quantity: data.quantity,
      quantityBefore: data.quantityBefore,
      quantityAfter: data.quantityAfter,
      buyingPrice: data.buyingPrice,
      destination: data.destination,
      notes: data.notes,
      userId: data.userId,
      createdById: data.userId,
    },
  });
}

async function checkLowStock(variantId: string, userId: string) {
  const variant = await db.productVariant.findUnique({
    where: { id: variantId },
    include: { product: true },
  });

  if (!variant) return;

  const totalQty = variant.storeQuantity + variant.shopQuantity;
  if (totalQty <= variant.lowStockThreshold) {
    const admins = await db.user.findMany({
      where: { role: { in: ["ADMIN", "MANAGER"] }, isActive: true, deletedAt: null },
    });

    await db.notification.createMany({
      data: admins.map((admin) => ({
        userId: admin.id,
        type: NotificationType.LOW_STOCK,
        title: "Low Stock Alert",
        message: `${variant.product.name} (${variant.color}/${variant.size}) has only ${totalQty} units left`,
        link: `/inventory/${variant.id}`,
        metadata: { variantId: variant.id, quantity: totalQty },
      })),
    });
  }
}

export async function recordGoodsIn(input: GoodsInInput, userId: string) {
  const imageUpdate = input.imageBase64
    ? {
        imageData: Buffer.from(
          input.imageBase64.replace(/^data:[^;]+;base64,/, ""),
          "base64"
        ),
        imageMimeType: input.imageMimeType || "image/jpeg",
      }
    : undefined;

  return db.$transaction(async (tx) => {
    let variant;

    if (input.variantId) {
      variant = await tx.productVariant.findUnique({
        where: { id: input.variantId },
        include: { product: true },
      });
      if (!variant) throw new Error("Product variant not found");
    } else {
      if (!input.productName || !input.designCode || !input.color || !input.size) {
        throw new Error("Product details required for new stock");
      }

      let product = await tx.product.findUnique({
        where: { designCode: input.designCode.toUpperCase() },
      });

      if (!product) {
        product = await tx.product.create({
          data: {
            name: input.productName,
            designCode: input.designCode.toUpperCase(),
            supplierId: input.supplierId,
            createdById: userId,
            ...(imageUpdate ?? {}),
          },
        });
      } else if (imageUpdate) {
        await tx.product.update({
          where: { id: product.id },
          data: imageUpdate,
        });
      }

      const sku = generateSKU(input.designCode, input.color, input.size);
      variant = await tx.productVariant.upsert({
        where: { sku },
        create: {
          productId: product.id,
          sku,
          color: input.color,
          size: input.size,
          buyingPrice: input.buyingPrice,
          sellingPrice: input.sellingPrice ?? input.buyingPrice * 2,
          storeQuantity: 0,
          createdById: userId,
          ...(imageUpdate ?? {}),
        },
        update: imageUpdate ? imageUpdate : {},
        include: { product: true },
      });
    }

    const quantityBefore = variant.storeQuantity;
    const quantityAfter = quantityBefore + input.quantity;

    await tx.productVariant.update({
      where: { id: variant.id },
      data: {
        storeQuantity: quantityAfter,
        buyingPrice: input.buyingPrice,
        updatedById: userId,
        ...(imageUpdate ?? {}),
      },
    });

    await createInventoryTransaction(tx, {
      variantId: variant.id,
      type: InventoryTransactionType.GOODS_IN,
      quantity: input.quantity,
      quantityBefore,
      quantityAfter,
      buyingPrice: input.buyingPrice,
      notes: input.notes,
      userId,
    });

    await logActivity({
      userId,
      action: "GOODS_IN",
      entity: "ProductVariant",
      entityId: variant.id,
      details: { quantity: input.quantity, quantityBefore, quantityAfter },
    });

    return { variantId: variant.id, quantityAfter };
  }).then(async (result) => {
    await checkLowStock(result.variantId, userId);
    return result;
  });
}

export async function recordGoodsOut(input: GoodsOutInput, userId: string) {
  return db.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({
      where: { id: input.variantId },
    });

    if (!variant) throw new Error("Product variant not found");
    if (variant.storeQuantity < input.quantity) {
      throw new Error(`Insufficient store stock. Available: ${variant.storeQuantity}`);
    }

    const quantityBefore = variant.storeQuantity;
    const quantityAfter = quantityBefore - input.quantity;

    await tx.productVariant.update({
      where: { id: variant.id },
      data: { storeQuantity: quantityAfter, updatedById: userId },
    });

    await createInventoryTransaction(tx, {
      variantId: variant.id,
      type: InventoryTransactionType.GOODS_OUT,
      quantity: input.quantity,
      quantityBefore,
      quantityAfter,
      destination: input.destination,
      notes: input.notes,
      userId,
    });

    if (input.destination === StockDestination.SHOP) {
      const shopBefore = variant.shopQuantity;
      const shopAfter = shopBefore + input.quantity;
      await tx.productVariant.update({
        where: { id: variant.id },
        data: { shopQuantity: shopAfter },
      });
      await createInventoryTransaction(tx, {
        variantId: variant.id,
        type: InventoryTransactionType.SHOP_TRANSFER,
        quantity: input.quantity,
        quantityBefore: shopBefore,
        quantityAfter: shopAfter,
        destination: StockDestination.SHOP,
        notes: "Auto transfer from goods out",
        userId,
      });
    }

    await logActivity({
      userId,
      action: "GOODS_OUT",
      entity: "ProductVariant",
      entityId: variant.id,
      details: { quantity: input.quantity, destination: input.destination },
    });

    return { variantId: variant.id, quantityAfter };
  });
}

export async function transferShopStock(input: ShopTransferInput, userId: string) {
  return db.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({
      where: { id: input.variantId },
    });

    if (!variant) throw new Error("Product variant not found");

    if (input.direction === "TO_SHOP") {
      if (variant.storeQuantity < input.quantity) {
        throw new Error(`Insufficient store stock. Available: ${variant.storeQuantity}`);
      }

      const storeBefore = variant.storeQuantity;
      const shopBefore = variant.shopQuantity;

      await tx.productVariant.update({
        where: { id: variant.id },
        data: {
          storeQuantity: storeBefore - input.quantity,
          shopQuantity: shopBefore + input.quantity,
          updatedById: userId,
        },
      });

      await createInventoryTransaction(tx, {
        variantId: variant.id,
        type: InventoryTransactionType.SHOP_TRANSFER,
        quantity: input.quantity,
        quantityBefore: shopBefore,
        quantityAfter: shopBefore + input.quantity,
        destination: StockDestination.SHOP,
        notes: input.notes,
        userId,
      });
    } else {
      if (variant.shopQuantity < input.quantity) {
        throw new Error(`Insufficient shop stock. Available: ${variant.shopQuantity}`);
      }

      const shopBefore = variant.shopQuantity;
      const storeBefore = variant.storeQuantity;

      await tx.productVariant.update({
        where: { id: variant.id },
        data: {
          shopQuantity: shopBefore - input.quantity,
          storeQuantity: storeBefore + input.quantity,
          updatedById: userId,
        },
      });

      await createInventoryTransaction(tx, {
        variantId: variant.id,
        type: InventoryTransactionType.SHOP_RETURN,
        quantity: input.quantity,
        quantityBefore: shopBefore,
        quantityAfter: shopBefore - input.quantity,
        notes: input.notes,
        userId,
      });
    }

    await logActivity({
      userId,
      action: input.direction === "TO_SHOP" ? "SHOP_TRANSFER" : "SHOP_RETURN",
      entity: "ProductVariant",
      entityId: variant.id,
      details: { quantity: input.quantity },
    });
  });
}

export async function getInventorySummary() {
  const variants = await db.productVariant.findMany({
    where: { deletedAt: null },
    include: { product: { include: { category: true, supplier: true } } },
  });

  const totalStoreQty = variants.reduce((sum, v) => sum + v.storeQuantity, 0);
  const totalShopQty = variants.reduce((sum, v) => sum + v.shopQuantity, 0);
  const totalValue = variants.reduce(
    (sum, v) => sum + v.storeQuantity * Number(v.buyingPrice),
    0
  );
  const lowStock = variants.filter(
    (v) => v.storeQuantity + v.shopQuantity <= v.lowStockThreshold
  );

  return { variants, totalStoreQty, totalShopQty, totalValue, lowStock };
}

export async function getInventoryHistory(variantId?: string, limit = 50) {
  return db.inventoryTransaction.findMany({
    where: {
      deletedAt: null,
      ...(variantId ? { variantId } : {}),
    },
    take: limit,
    orderBy: { createdAt: "desc" },
    include: {
      variant: { include: { product: true } },
      user: { select: { id: true, name: true } },
    },
  });
}
