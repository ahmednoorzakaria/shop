import { db } from "@/lib/db";

export function getProductImageUrl(productId: string) {
  return `/api/images/product/${productId}`;
}

export function getVariantImageUrl(variantId: string) {
  return `/api/images/variant/${variantId}`;
}

export async function getProductByDesignCode(designCode: string) {
  const product = await db.product.findFirst({
    where: { designCode: designCode.toUpperCase(), deletedAt: null },
    include: {
      category: true,
      supplier: true,
      variants: {
        where: { deletedAt: null },
        select: {
          id: true,
          sku: true,
          color: true,
          size: true,
          storeQuantity: true,
          shopQuantity: true,
          buyingPrice: true,
          sellingPrice: true,
          imageData: true,
          imageMimeType: true,
        },
      },
    },
  });

  if (!product) return null;

  const { imageData: _img, ...rest } = product;
  return {
    ...rest,
    hasImage: !!product.imageData,
    imageUrl: product.imageData ? getProductImageUrl(product.id) : null,
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      storeQuantity: v.storeQuantity,
      shopQuantity: v.shopQuantity,
      buyingPrice: Number(v.buyingPrice),
      sellingPrice: Number(v.sellingPrice),
      hasImage: !!v.imageData,
      imageUrl: v.imageData ? getVariantImageUrl(v.id) : null,
    })),
  };
}

export async function getVariantDetail(variantId: string) {
  const variant = await db.productVariant.findFirst({
    where: { id: variantId, deletedAt: null },
    include: {
      product: {
        include: { category: true, supplier: true },
      },
    },
  });

  if (!variant) return null;

  const [goodsInHistory, salesHistory, allVariants] = await Promise.all([
    db.inventoryTransaction.findMany({
      where: { variantId, type: "GOODS_IN", deletedAt: null },
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, name: true } } },
    }),
    db.orderItem.findMany({
      where: { variantId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      include: {
        order: {
          include: {
            customer: { select: { id: true, name: true, phone: true } },
            salesperson: { select: { name: true } },
          },
        },
      },
    }),
    db.productVariant.findMany({
      where: { productId: variant.productId, deletedAt: null },
      select: {
        id: true,
        color: true,
        size: true,
        storeQuantity: true,
        shopQuantity: true,
        buyingPrice: true,
        sellingPrice: true,
      },
    }),
  ]);

  let totalQtyBought = 0;
  let totalCost = 0;
  for (const tx of goodsInHistory) {
    if (tx.buyingPrice) {
      totalQtyBought += tx.quantity;
      totalCost += tx.quantity * Number(tx.buyingPrice);
    }
  }
  const averageBuyingPrice = totalQtyBought > 0 ? totalCost / totalQtyBought : Number(variant.buyingPrice);

  const totalSold = salesHistory.reduce((sum, item) => sum + item.quantity, 0);
  const totalRevenue = salesHistory.reduce((sum, item) => sum + Number(item.total), 0);

  const productHasImage = !!variant.product.imageData;
  const variantHasImage = !!variant.imageData;

  return {
    id: variant.id,
    sku: variant.sku,
    color: variant.color,
    size: variant.size,
    storeQuantity: variant.storeQuantity,
    shopQuantity: variant.shopQuantity,
    buyingPrice: Number(variant.buyingPrice),
    sellingPrice: Number(variant.sellingPrice),
    averageBuyingPrice,
    totalSold,
    totalRevenue,
    imageUrl: variantHasImage
      ? getVariantImageUrl(variant.id)
      : productHasImage
      ? getProductImageUrl(variant.product.id)
      : null,
    product: {
      id: variant.product.id,
      name: variant.product.name,
      designCode: variant.product.designCode,
      description: variant.product.description,
      barcode: variant.product.barcode,
      category: variant.product.category?.name ?? null,
      supplier: variant.product.supplier?.name ?? null,
      imageUrl: productHasImage ? getProductImageUrl(variant.product.id) : null,
    },
    allVariants,
    purchaseHistory: goodsInHistory.map((tx) => ({
      id: tx.id,
      quantity: tx.quantity,
      buyingPrice: tx.buyingPrice ? Number(tx.buyingPrice) : null,
      totalCost: tx.buyingPrice ? tx.quantity * Number(tx.buyingPrice) : null,
      date: tx.createdAt,
      receivedBy: tx.user.name,
      notes: tx.notes,
    })),
    salesHistory: salesHistory.map((item) => ({
      id: item.id,
      orderId: item.order.id,
      receiptNumber: item.order.receiptNumber,
      customerName: item.order.customerName,
      customerPhone: item.order.customerPhone,
      customer: item.order.customer,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice),
      total: Number(item.total),
      paymentMethod: item.order.paymentMethod,
      paymentStatus: item.order.paymentStatus,
      fulfillmentStatus: item.order.fulfillmentStatus,
      date: item.order.createdAt,
      salesperson: item.order.salesperson.name,
    })),
  };
}
