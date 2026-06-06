"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Package, Store, ShoppingBag, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge, paymentBadge, paymentMethodLabel, paymentStatusLabel, fulfillmentStatusLabel, statusBadge } from "@/components/ui/badge";
import { LoadingSpinner } from "@/components/ui/loading";
import { formatCurrency, formatDate } from "@/lib/utils";

interface VariantDetail {
  id: string;
  sku: string;
  color: string;
  size: string;
  storeQuantity: number;
  shopQuantity: number;
  buyingPrice: number;
  sellingPrice: number;
  averageBuyingPrice: number;
  totalSold: number;
  totalRevenue: number;
  imageUrl: string | null;
  product: {
    id: string;
    name: string;
    designCode: string;
    description: string | null;
    category: string | null;
    supplier: string | null;
    imageUrl: string | null;
  };
  allVariants: { id: string; color: string; size: string; storeQuantity: number; shopQuantity: number }[];
  purchaseHistory: {
    id: string;
    quantity: number;
    buyingPrice: number | null;
    totalCost: number | null;
    date: string;
    receivedBy: string;
  }[];
  salesHistory: {
    id: string;
    orderId: string;
    receiptNumber: string;
    customerName: string;
    customerPhone: string;
    quantity: number;
    unitPrice: number;
    total: number;
    paymentMethod: string;
    paymentStatus: string;
    fulfillmentStatus: string;
    date: string;
    salesperson: string;
  }[];
}

export default function InventoryDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const [detail, setDetail] = useState<VariantDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/inventory/${id}`)
      .then((r) => r.json())
      .then(setDetail)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="flex h-64 items-center justify-center"><LoadingSpinner /></div>;
  if (!detail) return <p className="text-center text-slate-500">Item not found</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-slide-up">
      <div className="flex items-center gap-3">
        <Link href="/inventory">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-900">{detail.product.name}</h1>
          <p className="text-sm text-slate-500">{detail.product.designCode} · {detail.sku}</p>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="grid sm:grid-cols-3">
          <div className="aspect-square bg-slate-100 sm:col-span-1">
            {detail.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={detail.imageUrl} alt={detail.product.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full min-h-[200px] items-center justify-center text-slate-400">
                <Package className="h-16 w-16" />
              </div>
            )}
          </div>
          <CardContent className="space-y-4 p-5 sm:col-span-2">
            <div>
              <p className="text-lg font-semibold">{detail.color} / {detail.size}</p>
              {detail.product.description && (
                <p className="mt-1 text-sm text-slate-500">{detail.product.description}</p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-blue-50 p-3">
                <p className="text-xs text-blue-600 flex items-center gap-1"><Package className="h-3 w-3" /> In Store</p>
                <p className="text-2xl font-bold text-blue-900">{detail.storeQuantity}</p>
              </div>
              <div className="rounded-xl bg-violet-50 p-3">
                <p className="text-xs text-violet-600 flex items-center gap-1"><Store className="h-3 w-3" /> In Shop</p>
                <p className="text-2xl font-bold text-violet-900">{detail.shopQuantity}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-slate-500">Selling Price</span><p className="font-semibold">{formatCurrency(detail.sellingPrice)}</p></div>
              <div><span className="text-slate-500">Last Buy Price</span><p className="font-semibold">{formatCurrency(detail.buyingPrice)}</p></div>
              <div><span className="text-slate-500">Avg Buy Price</span><p className="font-semibold text-emerald-600">{formatCurrency(detail.averageBuyingPrice)}</p></div>
              <div><span className="text-slate-500">Total Sold</span><p className="font-semibold">{detail.totalSold} units</p></div>
            </div>
            {(detail.product.category || detail.product.supplier) && (
              <div className="flex flex-wrap gap-2">
                {detail.product.category && <Badge variant="secondary">{detail.product.category}</Badge>}
                {detail.product.supplier && <Badge variant="outline">Supplier: {detail.product.supplier}</Badge>}
              </div>
            )}
          </CardContent>
        </div>
      </Card>

      {detail.allVariants.length > 1 && (
        <Card>
          <CardHeader><CardTitle>All Variants of This Design</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {detail.allVariants.map((v) => (
              <Link key={v.id} href={`/inventory/${v.id}`}>
                <div className={`flex justify-between rounded-xl p-3 transition-colors hover:bg-slate-50 ${v.id === detail.id ? "bg-violet-50 border border-violet-200" : "border border-slate-100"}`}>
                  <span className="font-medium">{v.color} / {v.size}</span>
                  <span className="text-sm text-slate-500">Store: {v.storeQuantity} · Shop: {v.shopQuantity}</span>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" /> Purchase History
          </CardTitle>
        </CardHeader>
        <CardContent>
          {detail.purchaseHistory.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">No purchase records yet</p>
          ) : (
            <div className="space-y-2">
              {detail.purchaseHistory.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3">
                  <div>
                    <p className="font-medium">{p.quantity} units @ {p.buyingPrice ? formatCurrency(p.buyingPrice) : "—"} each</p>
                    <p className="text-xs text-slate-500">{formatDate(p.date)} · Received by {p.receivedBy}</p>
                  </div>
                  <p className="font-semibold text-slate-900">{p.totalCost ? formatCurrency(p.totalCost) : "—"}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5" /> Who Bought This
          </CardTitle>
        </CardHeader>
        <CardContent>
          {detail.salesHistory.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">No sales yet</p>
          ) : (
            <div className="space-y-2">
              {detail.salesHistory.map((sale) => (
                <Link key={sale.id} href={`/orders/${sale.orderId}`}>
                  <div className="rounded-xl border border-slate-100 p-3 transition-colors hover:bg-slate-50">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-slate-900">{sale.customerName}</p>
                        <p className="text-xs text-slate-500">{sale.customerPhone} · {sale.receiptNumber}</p>
                        <p className="text-xs text-slate-400 mt-1">
                          {sale.quantity} x {formatCurrency(sale.unitPrice)} = {formatCurrency(sale.total)}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs text-slate-400">{formatDate(sale.date)}</p>
                        <div className="mt-1 flex flex-wrap justify-end gap-1">
                          <Badge variant={paymentBadge(sale.paymentMethod)}>{paymentMethodLabel(sale.paymentMethod)}</Badge>
                          <Badge variant={statusBadge(sale.paymentStatus)}>{paymentStatusLabel(sale.paymentStatus)}</Badge>
                          <Badge variant={statusBadge(sale.fulfillmentStatus)}>{fulfillmentStatusLabel(sale.fulfillmentStatus)}</Badge>
                        </div>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
