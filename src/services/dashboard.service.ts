import { db } from "@/lib/db";
import { getSalesAnalytics } from "./order.service";
import { getInventorySummary } from "./inventory.service";
import { getRecentActivities } from "./activity.service";

export async function getDashboardData() {
  const [todaySales, weekSales, monthSales, inventory, recentOrders, activities, activeUsers] =
    await Promise.all([
      getSalesAnalytics("day"),
      getSalesAnalytics("week"),
      getSalesAnalytics("month"),
      getInventorySummary(),
      db.order.findMany({
        where: { deletedAt: null },
        take: 10,
        orderBy: { createdAt: "desc" },
        include: {
          salesperson: { select: { name: true } },
          items: true,
        },
      }),
      getRecentActivities(15),
      db.user.findMany({
        where: { isActive: true, deletedAt: null },
        select: { id: true, name: true, role: true, updatedAt: true },
        take: 10,
      }),
    ]);

  return {
    todaySales,
    weekSales,
    monthSales,
    inventory: {
      totalStoreQty: inventory.totalStoreQty,
      totalShopQty: inventory.totalShopQty,
      totalValue: inventory.totalValue,
      lowStockCount: inventory.lowStock.length,
      lowStock: inventory.lowStock.slice(0, 5),
    },
    recentOrders,
    activities,
    activeUsers,
  };
}

export async function getRevenueChartData(days = 30) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const orders = await db.order.findMany({
    where: {
      deletedAt: null,
      paymentStatus: { in: ["PAID", "PAID_HALF"] },
      createdAt: { gte: startDate },
    },
    select: { createdAt: true, total: true },
    orderBy: { createdAt: "asc" },
  });

  const dailyMap = orders.reduce(
    (acc, o) => {
      const date = o.createdAt.toISOString().slice(0, 10);
      acc[date] = (acc[date] || 0) + Number(o.total);
      return acc;
    },
    {} as Record<string, number>
  );

  return Object.entries(dailyMap).map(([date, revenue]) => ({ date, revenue }));
}
