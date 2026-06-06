"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  DollarSign,
  Package,
  ShoppingCart,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
} from "lucide-react";
import { StatCard, Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge, paymentBadge, statusBadge } from "@/components/ui/badge";
import { LoadingSpinner } from "@/components/ui/loading";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

interface DashboardData {
  todaySales: { totalRevenue: number; orderCount: number; topProducts: { name: string; quantity: number }[] };
  weekSales: { totalRevenue: number; orderCount: number };
  monthSales: { totalRevenue: number; orderCount: number };
  inventory: {
    totalStoreQty: number;
    totalShopQty: number;
    totalValue: number;
    lowStockCount: number;
    lowStock: { id: string; color: string; size: string; storeQuantity: number; shopQuantity: number; product: { name: string } }[];
  };
  recentOrders: {
    id: string;
    receiptNumber: string;
    customerName: string;
    total: number;
    paymentMethod: string;
    paymentStatus: string;
    createdAt: string;
    salesperson: { name: string };
  }[];
  activities: {
    id: string;
    action: string;
    entity: string;
    createdAt: string;
    user: { name: string };
  }[];
  chartData: { date: string; revenue: number }[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500">Overview of your shop performance</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard
          title="Today's Sales"
          value={formatCurrency(data.todaySales.totalRevenue)}
          subtitle={`${data.todaySales.orderCount} orders`}
          icon={DollarSign}
        />
        <StatCard
          title="This Week"
          value={formatCurrency(data.weekSales.totalRevenue)}
          subtitle={`${data.weekSales.orderCount} orders`}
          icon={TrendingUp}
        />
        <StatCard
          title="Shop Stock"
          value={String(data.inventory.totalShopQty)}
          subtitle={`Store: ${data.inventory.totalStoreQty}`}
          icon={Package}
        />
        <StatCard
          title="Low Stock"
          value={String(data.inventory.lowStockCount)}
          subtitle="Items need restock"
          icon={AlertTriangle}
          className={data.inventory.lowStockCount > 0 ? "border-amber-200" : ""}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Revenue (30 days)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(5)} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v) => formatCurrency(Number(v))} />
                  <Bar dataKey="revenue" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Products Today</CardTitle>
          </CardHeader>
          <CardContent>
            {data.todaySales.topProducts?.length ? (
              <div className="space-y-3">
                {data.todaySales.topProducts.slice(0, 5).map((p, i) => (
                  <div key={i} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                    <div>
                      <p className="font-medium text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.quantity} sold</p>
                    </div>
                    <Badge variant="default">#{i + 1}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-slate-400">No sales today yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Orders</CardTitle>
            <Link href="/orders" className="text-sm text-violet-600 flex items-center gap-1">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.recentOrders.slice(0, 5).map((order) => (
                <Link
                  key={order.id}
                  href={`/orders/${order.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3 transition-colors hover:bg-slate-50"
                >
                  <div>
                    <p className="font-medium text-slate-900">{order.receiptNumber}</p>
                    <p className="text-xs text-slate-500">
                      {order.customerName} · {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-900">{formatCurrency(Number(order.total))}</p>
                    <Badge variant={paymentBadge(order.paymentMethod)} className="mt-1">
                      {order.paymentMethod}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.activities.slice(0, 8).map((activity) => (
                <div key={activity.id} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
                  <div className="mt-0.5 h-2 w-2 rounded-full bg-violet-500" />
                  <div>
                    <p className="text-sm text-slate-900">
                      <span className="font-medium">{activity.user.name}</span>{" "}
                      {activity.action.toLowerCase().replace(/_/g, " ")}
                    </p>
                    <p className="text-xs text-slate-400">
                      {activity.entity} · {formatDate(activity.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {data.inventory.lowStock.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-800">
              <AlertTriangle className="h-5 w-5" />
              Low Stock Alerts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {data.inventory.lowStock.map((item) => (
                <div key={item.id} className="rounded-xl bg-white p-3 shadow-sm">
                  <p className="font-medium text-slate-900">{item.product.name}</p>
                  <p className="text-xs text-slate-500">
                    {item.color} / {item.size}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-amber-600">
                    {item.storeQuantity + item.shopQuantity} units left
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
