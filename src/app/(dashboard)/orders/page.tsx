"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ShoppingCart, Plus, Minus, Trash2, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge, paymentBadge, paymentMethodLabel, paymentStatusLabel, fulfillmentStatusLabel, statusBadge } from "@/components/ui/badge";
import { LoadingSpinner, EmptyState } from "@/components/ui/loading";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useCartStore } from "@/stores/app-store";
import { createOrderAction } from "@/actions";

interface Variant {
  id: string;
  color: string;
  size: string;
  shopQuantity: number;
  sellingPrice: string;
  imageUrl?: string;
  product: { name: string; designCode: string };
}

interface Order {
  id: string;
  receiptNumber: string;
  customerName: string;
  total: string;
  paymentMethod: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  createdAt: string;
}

export default function OrdersPage() {
  const [tab, setTab] = useState<"pos" | "history">("pos");
  const [variants, setVariants] = useState<Variant[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<"NOT_PAID" | "PAID_HALF" | "PAID">("PAID");
  const [fulfillmentStatus, setFulfillmentStatus] = useState<"NOT_TAKEN" | "TAKEN">("NOT_TAKEN");
  const [amountPaid, setAmountPaid] = useState("");
  const [search, setSearch] = useState("");

  const cart = useCartStore();

  useEffect(() => {
    Promise.all([
      fetch("/api/inventory").then((r) => r.json()),
      fetch("/api/orders").then((r) => r.json()),
    ]).then(([inv, ord]) => {
      setVariants(
        inv.summary?.variants?.filter((v: Variant) => v.shopQuantity > 0) ?? []
      );
      setOrders(ord.orders ?? []);
    }).finally(() => setLoading(false));
  }, []);

  const filteredVariants = variants.filter(
    (v) =>
      v.product.name.toLowerCase().includes(search.toLowerCase()) ||
      v.product.designCode.toLowerCase().includes(search.toLowerCase())
  );

  async function checkout() {
    if (!cart.customerName || !cart.customerPhone) {
      toast.error("Customer name and phone required");
      return;
    }
    if (cart.items.length === 0) {
      toast.error("Cart is empty");
      return;
    }

    setSubmitting(true);
    const result = await createOrderAction({
      customerName: cart.customerName,
      customerPhone: cart.customerPhone,
      items: cart.items.map((i) => ({
        variantId: i.variantId,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
      discount: cart.discount,
      paymentMethod: cart.paymentMethod,
      paymentStatus,
      fulfillmentStatus,
      amountPaid: amountPaid ? Number(amountPaid) : undefined,
    });
    setSubmitting(false);

    if (result.error) toast.error(result.error);
    else {
      toast.success("Order created!");
      cart.clearCart();
      setTab("history");
      if (result.data?.id) {
        window.location.href = `/orders/${result.data.id}`;
      }
    }
  }

  if (loading) return <div className="flex h-64 items-center justify-center"><LoadingSpinner /></div>;

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Orders & POS</h1>
          <p className="text-sm text-slate-500">Create sales and manage orders</p>
        </div>
        <div className="flex gap-2">
          <Button variant={tab === "pos" ? "default" : "outline"} onClick={() => setTab("pos")}>
            <ShoppingCart className="h-4 w-4" /> POS
          </Button>
          <Button variant={tab === "history" ? "default" : "outline"} onClick={() => setTab("history")}>
            History
          </Button>
        </div>
      </div>

      {tab === "pos" && (
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-3 space-y-4">
            <Input
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="grid gap-2 sm:grid-cols-2">
              {filteredVariants.map((v) => (
                <button
                  key={v.id}
                  onClick={() =>
                    cart.addItem({
                      variantId: v.id,
                      productName: v.product.name,
                      designCode: v.product.designCode,
                      color: v.color,
                      size: v.size,
                      unitPrice: Number(v.sellingPrice),
                      quantity: 1,
                      maxQuantity: v.shopQuantity,
                    })
                  }
                  className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-3 text-left transition-all hover:border-violet-200 hover:shadow-md active:scale-[0.98]"
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/images/variant/${v.id}`}
                      alt=""
                      className="h-full w-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                  </div>
                  <div className="flex flex-1 items-center justify-between min-w-0">
                    <div>
                      <p className="font-medium text-slate-900">{v.product.name}</p>
                      <p className="text-xs text-slate-500">{v.color}/{v.size}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-violet-600">{formatCurrency(Number(v.sellingPrice))}</p>
                      <p className="text-xs text-slate-400">{v.shopQuantity} avail</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <Card className="lg:col-span-2 lg:sticky lg:top-20 h-fit">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" /> Cart ({cart.items.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                <div className="space-y-1">
                  <Label>Customer Name</Label>
                  <Input
                    value={cart.customerName}
                    onChange={(e) => cart.setCustomer(e.target.value, cart.customerPhone)}
                    placeholder="John Doe"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Phone</Label>
                  <Input
                    value={cart.customerPhone}
                    onChange={(e) => cart.setCustomer(cart.customerName, e.target.value)}
                    placeholder="0712345678"
                  />
                </div>
              </div>

              {cart.items.length === 0 ? (
                <p className="py-4 text-center text-sm text-slate-400">Tap products to add</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {cart.items.map((item) => (
                    <div key={item.variantId} className="flex items-center gap-2 rounded-lg bg-slate-50 p-2">
                      <div className="flex-1 min-w-0">
                        <p className="truncate text-sm font-medium">{item.productName}</p>
                        <p className="text-xs text-slate-500">{item.color}/{item.size}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => cart.updateQuantity(item.variantId, item.quantity - 1)}>
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-6 text-center text-sm">{item.quantity}</span>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => cart.updateQuantity(item.variantId, item.quantity + 1)}>
                          <Plus className="h-3 w-3" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-red-500" onClick={() => cart.removeItem(item.variantId)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2 border-t pt-3">
                <div className="flex justify-between text-sm">
                  <span>Subtotal</span>
                  <span>{formatCurrency(cart.subtotal())}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Label className="shrink-0">Discount</Label>
                  <Input
                    type="number"
                    min="0"
                    value={cart.discount || ""}
                    onChange={(e) => cart.setDiscount(Number(e.target.value) || 0)}
                    className="h-9"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Payment Method</Label>
                  <Select
                    value={cart.paymentMethod}
                    onChange={(e) => cart.setPaymentMethod(e.target.value as "CASH" | "MPESA" | "EQUITY_BANK")}
                  >
                    <option value="CASH">Cash</option>
                    <option value="MPESA">M-Pesa</option>
                    <option value="EQUITY_BANK">Equity Bank</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Payment Status</Label>
                  <Select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as typeof paymentStatus)}>
                    <option value="PAID">Paid</option>
                    <option value="PAID_HALF">Paid Half</option>
                    <option value="NOT_PAID">Not Paid</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Item Status</Label>
                  <Select value={fulfillmentStatus} onChange={(e) => setFulfillmentStatus(e.target.value as typeof fulfillmentStatus)}>
                    <option value="NOT_TAKEN">Not Taken</option>
                    <option value="TAKEN">Taken</option>
                  </Select>
                </div>
                {paymentStatus === "PAID_HALF" && (
                  <div className="space-y-1">
                    <Label>Amount Paid (KES)</Label>
                    <Input type="number" min="0" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} placeholder="Half payment amount" />
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold">
                  <span>Total</span>
                  <span className="text-violet-600">{formatCurrency(cart.total())}</span>
                </div>
              </div>

              <Button className="w-full" size="lg" onClick={checkout} disabled={submitting || cart.items.length === 0}>
                <CreditCard className="h-4 w-4" />
                {submitting ? "Processing..." : "Complete Sale"}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "history" && (
        orders.length === 0 ? (
          <EmptyState title="No orders yet" description="Create your first sale using POS" />
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <Link key={order.id} href={`/orders/${order.id}`}>
                <Card className="p-4 transition-colors hover:bg-slate-50">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">{order.receiptNumber}</p>
                      <p className="text-sm text-slate-500">{order.customerName} · {formatDate(order.createdAt)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-900">{formatCurrency(Number(order.total))}</p>
                      <div className="mt-1 flex flex-wrap justify-end gap-1">
                        <Badge variant={paymentBadge(order.paymentMethod)}>{paymentMethodLabel(order.paymentMethod)}</Badge>
                        <Badge variant={statusBadge(order.paymentStatus)}>{paymentStatusLabel(order.paymentStatus)}</Badge>
                        <Badge variant={statusBadge(order.fulfillmentStatus)}>{fulfillmentStatusLabel(order.fulfillmentStatus)}</Badge>
                      </div>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )
      )}
    </div>
  );
}
