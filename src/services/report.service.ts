import { db } from "@/lib/db";
import * as XLSX from "xlsx";

export async function generateSalesReport(filters: {
  dateFrom?: Date;
  dateTo?: Date;
  salespersonId?: string;
}) {
  const orders = await db.order.findMany({
    where: {
      deletedAt: null,
      ...(filters.dateFrom || filters.dateTo
        ? {
            createdAt: {
              ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
              ...(filters.dateTo ? { lte: filters.dateTo } : {}),
            },
          }
        : {}),
      ...(filters.salespersonId ? { salespersonId: filters.salespersonId } : {}),
    },
    include: {
      salesperson: { select: { name: true } },
      items: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const totalRevenue = orders.reduce((sum, o) => sum + Number(o.total), 0);
  const totalDiscount = orders.reduce((sum, o) => sum + Number(o.discount), 0);

  return {
    orders,
    summary: {
      count: orders.length,
      totalRevenue,
      totalDiscount,
      averageOrder: orders.length ? totalRevenue / orders.length : 0,
    },
  };
}

export async function generateInventoryReport() {
  const variants = await db.productVariant.findMany({
    where: { deletedAt: null },
    include: {
      product: { include: { category: true, supplier: true } },
    },
  });

  const storeValue = variants.reduce(
    (sum, v) => sum + v.storeQuantity * Number(v.buyingPrice),
    0
  );
  const shopValue = variants.reduce(
    (sum, v) => sum + v.shopQuantity * Number(v.sellingPrice),
    0
  );

  return {
    variants,
    summary: {
      totalVariants: variants.length,
      totalStoreQty: variants.reduce((s, v) => s + v.storeQuantity, 0),
      totalShopQty: variants.reduce((s, v) => s + v.shopQuantity, 0),
      storeValue,
      shopValue,
    },
  };
}

export async function generateProfitReport(dateFrom: Date, dateTo: Date) {
  const orders = await db.order.findMany({
    where: {
      deletedAt: null,
      createdAt: { gte: dateFrom, lte: dateTo },
    },
    include: {
      items: {
        include: {
          variant: { select: { buyingPrice: true } },
        },
      },
    },
  });

  let revenue = 0;
  let cost = 0;

  for (const order of orders) {
    revenue += Number(order.total);
    for (const item of order.items) {
      cost += item.quantity * Number(item.variant.buyingPrice);
    }
  }

  return {
    revenue,
    cost,
    profit: revenue - cost,
    margin: revenue ? ((revenue - cost) / revenue) * 100 : 0,
    orderCount: orders.length,
  };
}

export async function generateActivityReport(dateFrom?: Date, dateTo?: Date) {
  return db.activityLog.findMany({
    where: {
      ...(dateFrom || dateTo
        ? {
            createdAt: {
              ...(dateFrom ? { gte: dateFrom } : {}),
              ...(dateTo ? { lte: dateTo } : {}),
            },
          }
        : {}),
    },
    include: { user: { select: { name: true, role: true } } },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
}

export function exportToCSV(data: Record<string, unknown>[], filename: string) {
  if (!data.length) return { csv: "", filename };

  const headers = Object.keys(data[0]);
  const rows = data.map((row) =>
    headers.map((h) => {
      const val = row[h];
      const str = val === null || val === undefined ? "" : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    }).join(",")
  );

  return {
    csv: [headers.join(","), ...rows].join("\n"),
    filename: `${filename}.csv`,
  };
}

export function exportToExcel(data: Record<string, unknown>[], filename: string) {
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Report");
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  return { buffer, filename: `${filename}.xlsx` };
}

export async function globalSearch(params: {
  q?: string;
  type?: string;
  dateFrom?: Date;
  dateTo?: Date;
  userId?: string;
  paymentMethod?: string;
  categoryId?: string;
}) {
  const q = params.q?.trim();
  if (!q) return { products: [], orders: [], customers: [], inventory: [] };

  const dateFilter =
    params.dateFrom || params.dateTo
      ? {
          createdAt: {
            ...(params.dateFrom ? { gte: params.dateFrom } : {}),
            ...(params.dateTo ? { lte: params.dateTo } : {}),
          },
        }
      : {};

  const [products, orders, customers, inventory] = await Promise.all([
    params.type === "all" || !params.type || params.type === "products"
      ? db.product.findMany({
          where: {
            deletedAt: null,
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { designCode: { contains: q, mode: "insensitive" } },
            ],
            ...(params.categoryId ? { categoryId: params.categoryId } : {}),
          },
          include: { variants: true, category: true },
          take: 20,
        })
      : [],
    params.type === "all" || !params.type || params.type === "orders" || params.type === "receipts"
      ? db.order.findMany({
          where: {
            deletedAt: null,
            OR: [
              { receiptNumber: { contains: q, mode: "insensitive" } },
              { customerName: { contains: q, mode: "insensitive" } },
              { customerPhone: { contains: q } },
            ],
            ...dateFilter,
            ...(params.userId ? { salespersonId: params.userId } : {}),
            ...(params.paymentMethod
              ? { paymentMethod: params.paymentMethod as "CASH" | "MPESA" | "EQUITY_BANK" }
              : {}),
          },
          take: 20,
          orderBy: { createdAt: "desc" },
        })
      : [],
    params.type === "all" || !params.type || params.type === "customers"
      ? db.customer.findMany({
          where: {
            deletedAt: null,
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { phone: { contains: q } },
            ],
          },
          take: 20,
        })
      : [],
    params.type === "all" || !params.type || params.type === "inventory"
      ? db.inventoryTransaction.findMany({
          where: {
            deletedAt: null,
            OR: [{ notes: { contains: q, mode: "insensitive" } }],
            ...dateFilter,
            ...(params.userId ? { userId: params.userId } : {}),
          },
          include: {
            variant: { include: { product: true } },
            user: { select: { name: true } },
          },
          take: 20,
          orderBy: { createdAt: "desc" },
        })
      : [],
  ]);

  return { products, orders, customers, inventory };
}
