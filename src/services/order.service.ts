import { NotificationType, PaymentStatus, OrderFulfillmentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { generateReceiptNumber } from "@/lib/utils";
import { logActivity } from "./activity.service";
import { getVariantImageUrl, getProductImageUrl } from "./product.service";
import type { OrderInput } from "@/lib/validations";

function resolveAmountPaid(total: number, paymentStatus: PaymentStatus, amountPaid?: number) {
  switch (paymentStatus) {
    case PaymentStatus.PAID:
      return total;
    case PaymentStatus.PAID_HALF:
      return amountPaid ?? Math.round(total / 2);
    case PaymentStatus.NOT_PAID:
      return 0;
    default:
      return amountPaid ?? 0;
  }
}

export async function createOrder(input: OrderInput, salespersonId: string) {
  return db.$transaction(async (tx) => {
    const itemsWithDetails = [];

    for (const item of input.items) {
      const variant = await tx.productVariant.findUnique({
        where: { id: item.variantId },
        include: { product: true },
      });

      if (!variant) throw new Error(`Product variant not found: ${item.variantId}`);
      if (variant.shopQuantity < item.quantity) {
        throw new Error(
          `Insufficient shop stock for ${variant.product.name} (${variant.color}/${variant.size}). Available: ${variant.shopQuantity}`
        );
      }

      const unitPrice = item.unitPrice ?? Number(variant.sellingPrice);
      itemsWithDetails.push({
        variant,
        quantity: item.quantity,
        unitPrice,
        total: unitPrice * item.quantity,
      });
    }

    const subtotal = itemsWithDetails.reduce((sum, i) => sum + i.total, 0);
    const total = Math.max(0, subtotal - input.discount);
    const amountPaid = resolveAmountPaid(total, input.paymentStatus as PaymentStatus, input.amountPaid);

    let customer = input.customerId
      ? await tx.customer.findUnique({ where: { id: input.customerId } })
      : await tx.customer.findUnique({ where: { phone: input.customerPhone } });

    if (!customer) {
      customer = await tx.customer.create({
        data: {
          name: input.customerName,
          phone: input.customerPhone,
          createdById: salespersonId,
        },
      });
    } else {
      await tx.customer.update({
        where: { id: customer.id },
        data: {
          name: input.customerName,
          totalSpent: { increment: total },
          orderCount: { increment: 1 },
          updatedById: salespersonId,
        },
      });
    }

    const order = await tx.order.create({
      data: {
        receiptNumber: generateReceiptNumber(),
        customerId: customer.id,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        subtotal,
        discount: input.discount,
        total,
        paymentMethod: input.paymentMethod,
        paymentStatus: input.paymentStatus,
        fulfillmentStatus: (input.fulfillmentStatus as OrderFulfillmentStatus) ?? OrderFulfillmentStatus.NOT_TAKEN,
        amountPaid,
        notes: input.notes,
        salespersonId,
        createdById: salespersonId,
        items: {
          create: itemsWithDetails.map((i) => ({
            variantId: i.variant.id,
            productName: i.variant.product.name,
            designCode: i.variant.product.designCode,
            color: i.variant.color,
            size: i.variant.size,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            total: i.total,
            createdById: salespersonId,
          })),
        },
        payments: {
          create: {
            amount: amountPaid,
            method: input.paymentMethod,
            status: input.paymentStatus,
            createdById: salespersonId,
          },
        },
      },
      include: {
        items: true,
        salesperson: { select: { id: true, name: true } },
        customer: true,
      },
    });

    for (const item of itemsWithDetails) {
      const shopBefore = item.variant.shopQuantity;
      const shopAfter = shopBefore - item.quantity;

      await tx.productVariant.update({
        where: { id: item.variant.id },
        data: { shopQuantity: shopAfter, updatedById: salespersonId },
      });

      await tx.inventoryTransaction.create({
        data: {
          variantId: item.variant.id,
          type: "SALE",
          quantity: item.quantity,
          quantityBefore: shopBefore,
          quantityAfter: shopAfter,
          userId: salespersonId,
          createdById: salespersonId,
          notes: `Order ${order.receiptNumber}`,
        },
      });
    }

    await logActivity({
      userId: salespersonId,
      action: "CREATE_ORDER",
      entity: "Order",
      entityId: order.id,
      details: { receiptNumber: order.receiptNumber, total },
    });

    const managers = await tx.user.findMany({
      where: { role: { in: ["ADMIN", "MANAGER"] }, isActive: true, deletedAt: null },
    });

    await tx.notification.createMany({
      data: managers.map((admin) => ({
        userId: admin.id,
        type: NotificationType.NEW_SALE,
        title: "New Sale",
        message: `Order ${order.receiptNumber} - KES ${total.toLocaleString()}`,
        link: `/orders/${order.id}`,
        metadata: { orderId: order.id },
      })),
    });

    if (input.paymentStatus === PaymentStatus.NOT_PAID || input.paymentStatus === PaymentStatus.PAID_HALF) {
      await tx.notification.create({
        data: {
          userId: salespersonId,
          type: NotificationType.PENDING_PAYMENT,
          title: "Pending Payment",
          message: `Order ${order.receiptNumber} has pending payment`,
          link: `/orders/${order.id}`,
        },
      });
    }

    return order;
  });
}

export async function getOrderById(id: string) {
  const order = await db.order.findFirst({
    where: { id, deletedAt: null },
    include: {
      items: {
        include: {
          variant: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  designCode: true,
                  imageData: true,
                  imageMimeType: true,
                },
              },
            },
          },
        },
      },
      salesperson: { select: { id: true, name: true } },
      customer: true,
      payments: true,
    },
  });

  if (!order) return null;

  return {
    ...order,
    subtotal: Number(order.subtotal),
    discount: Number(order.discount),
    total: Number(order.total),
    amountPaid: Number(order.amountPaid),
    items: order.items.map((item) => {
      const variantHasImage = !!item.variant.imageData;
      const productHasImage = !!item.variant.product.imageData;
      return {
        ...item,
        unitPrice: Number(item.unitPrice),
        total: Number(item.total),
        imageUrl: variantHasImage
          ? getVariantImageUrl(item.variant.id)
          : productHasImage
          ? getProductImageUrl(item.variant.product.id)
          : null,
      };
    }),
    payments: order.payments.map((p) => ({
      ...p,
      amount: Number(p.amount),
    })),
    customer: order.customer
      ? { ...order.customer, totalSpent: Number(order.customer.totalSpent) }
      : null,
  };
}

export async function updateOrderStatus(
  id: string,
  data: {
    paymentStatus?: PaymentStatus;
    fulfillmentStatus?: OrderFulfillmentStatus;
    amountPaid?: number;
  },
  userId: string
) {
  const order = await db.order.findFirst({ where: { id, deletedAt: null } });
  if (!order) throw new Error("Order not found");

  const paymentStatus = data.paymentStatus ?? order.paymentStatus;
  const amountPaid = resolveAmountPaid(
    Number(order.total),
    paymentStatus,
    data.amountPaid ?? Number(order.amountPaid)
  );

  const updated = await db.order.update({
    where: { id },
    data: {
      paymentStatus,
      fulfillmentStatus: data.fulfillmentStatus ?? order.fulfillmentStatus,
      amountPaid,
      updatedById: userId,
    },
    include: {
      items: { include: { variant: { include: { product: true } } } },
      salesperson: { select: { id: true, name: true } },
      customer: true,
      payments: true,
    },
  });

  await logActivity({
    userId,
    action: "UPDATE_ORDER_STATUS",
    entity: "Order",
    entityId: id,
    details: { paymentStatus, fulfillmentStatus: data.fulfillmentStatus },
  });

  return getOrderById(updated.id);
}

export async function getOrders(filters?: {
  dateFrom?: Date;
  dateTo?: Date;
  salespersonId?: string;
  paymentMethod?: string;
  limit?: number;
}) {
  return db.order.findMany({
    where: {
      deletedAt: null,
      ...(filters?.dateFrom || filters?.dateTo
        ? {
            createdAt: {
              ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
              ...(filters.dateTo ? { lte: filters.dateTo } : {}),
            },
          }
        : {}),
      ...(filters?.salespersonId ? { salespersonId: filters.salespersonId } : {}),
      ...(filters?.paymentMethod
        ? { paymentMethod: filters.paymentMethod as "CASH" | "MPESA" | "EQUITY_BANK" }
        : {}),
    },
    take: filters?.limit ?? 50,
    orderBy: { createdAt: "desc" },
    include: {
      salesperson: { select: { id: true, name: true } },
      items: true,
    },
  });
}

export async function getSalesAnalytics(period: "day" | "week" | "month" = "day") {
  const now = new Date();
  let startDate: Date;

  switch (period) {
    case "week":
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case "month":
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    default:
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  const orders = await db.order.findMany({
    where: {
      deletedAt: null,
      paymentStatus: { in: ["PAID", "PAID_HALF"] },
      createdAt: { gte: startDate },
    },
    include: { items: true },
  });

  const totalRevenue = orders.reduce((sum, o) => sum + Number(o.total), 0);
  const orderCount = orders.length;

  const paymentBreakdown = orders.reduce(
    (acc, o) => {
      acc[o.paymentMethod] = (acc[o.paymentMethod] || 0) + Number(o.total);
      return acc;
    },
    {} as Record<string, number>
  );

  const productSales = orders.flatMap((o) => o.items).reduce(
    (acc, item) => {
      const key = `${item.designCode}-${item.color}-${item.size}`;
      if (!acc[key]) {
        acc[key] = {
          name: item.productName,
          designCode: item.designCode,
          color: item.color,
          size: item.size,
          quantity: 0,
          revenue: 0,
        };
      }
      acc[key].quantity += item.quantity;
      acc[key].revenue += Number(item.total);
      return acc;
    },
    {} as Record<
      string,
      { name: string; designCode: string; color: string; size: string; quantity: number; revenue: number }
    >
  );

  const topProducts = Object.values(productSales)
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 10);

  const dailySales = orders.reduce(
    (acc, o) => {
      const date = o.createdAt.toISOString().slice(0, 10);
      acc[date] = (acc[date] || 0) + Number(o.total);
      return acc;
    },
    {} as Record<string, number>
  );

  return {
    totalRevenue,
    orderCount,
    paymentBreakdown,
    topProducts,
    dailySales: Object.entries(dailySales).map(([date, revenue]) => ({ date, revenue })),
  };
}
