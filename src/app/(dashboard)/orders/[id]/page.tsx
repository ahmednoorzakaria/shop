"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Printer, Download, MessageCircle, ArrowLeft, User, Phone, CreditCard, Package } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Badge,
  paymentBadge,
  paymentMethodLabel,
  paymentStatusLabel,
  fulfillmentStatusLabel,
  statusBadge,
} from "@/components/ui/badge";
import { LoadingSpinner } from "@/components/ui/loading";
import { formatCurrency, formatDate } from "@/lib/utils";
import { sendReceiptWhatsAppAction } from "@/actions";

interface OrderDetail {
  id: string;
  receiptNumber: string;
  customerName: string;
  customerPhone: string;
  subtotal: number;
  discount: number;
  total: number;
  amountPaid: number;
  paymentMethod: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  createdAt: string;
  notes?: string;
  salesperson: { name: string };
  customer?: { id: string; name: string; phone: string; email?: string; totalSpent: number; orderCount: number } | null;
  items: {
    id: string;
    productName: string;
    designCode: string;
    color: string;
    size: string;
    quantity: number;
    unitPrice: number;
    total: number;
    imageUrl: string | null;
  }[];
}

export default function OrderDetailPage() {
  const params = useParams();
  const receiptRef = useRef<HTMLDivElement>(null);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState("");
  const [fulfillmentStatus, setFulfillmentStatus] = useState("");
  const [amountPaid, setAmountPaid] = useState("");

  const loadOrder = () => {
    fetch(`/api/orders/${params.id}`)
      .then((r) => r.json())
      .then((data) => {
        setOrder(data);
        setPaymentStatus(data.paymentStatus);
        setFulfillmentStatus(data.fulfillmentStatus);
        setAmountPaid(String(data.amountPaid ?? 0));
      })
      .finally(() => setLoading(false));
  };

  useEffect(loadOrder, [params.id]);

  async function handleWhatsApp() {
    if (!order) return;
    setSending(true);
    const result = await sendReceiptWhatsAppAction(order.id);
    setSending(false);
    if (result.error) toast.error(result.error);
    else toast.success("Receipt sent via WhatsApp!");
  }

  async function handleStatusUpdate() {
    if (!order) return;
    setSaving(true);
    const res = await fetch(`/api/orders/${order.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        paymentStatus,
        fulfillmentStatus,
        amountPaid: Number(amountPaid),
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) toast.error(data.error);
    else {
      toast.success("Order updated");
      setOrder(data);
    }
  }

  function handlePrint() {
    window.print();
  }

  async function handleDownloadPDF() {
    if (!receiptRef.current || !order) return;
    const html2canvas = (await import("html2canvas")).default;
    const jsPDF = (await import("jspdf")).default;
    const canvas = await html2canvas(receiptRef.current, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: [80, 200] });
    const imgWidth = 70;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    pdf.addImage(imgData, "PNG", 5, 5, imgWidth, imgHeight);
    pdf.save(`${order.receiptNumber}.pdf`);
  }

  if (loading) return <div className="flex h-64 items-center justify-center"><LoadingSpinner /></div>;
  if (!order) return <p className="text-center text-slate-500">Order not found</p>;

  const shopName = process.env.NEXT_PUBLIC_SHOP_NAME || "Fashion Shop";
  const balance = order.total - order.amountPaid;

  return (
    <div className="mx-auto max-w-2xl space-y-4 animate-slide-up">
      <div className="flex items-center gap-3 no-print">
        <Link href="/orders">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Order Details</h1>
          <p className="text-sm text-slate-500">{order.receiptNumber}</p>
        </div>
      </div>

      <Card className="no-print">
        <CardHeader><CardTitle>Order Status</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Payment Status</Label>
            <Select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
              <option value="NOT_PAID">Not Paid</option>
              <option value="PAID_HALF">Paid Half</option>
              <option value="PAID">Paid</option>
              <option value="REFUNDED">Refunded</option>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Item Status</Label>
            <Select value={fulfillmentStatus} onChange={(e) => setFulfillmentStatus(e.target.value)}>
              <option value="NOT_TAKEN">Not Taken</option>
              <option value="TAKEN">Taken</option>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Amount Paid (KES)</Label>
            <Input type="number" min="0" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} />
          </div>
          <div className="flex items-end">
            <Button onClick={handleStatusUpdate} disabled={saving} className="w-full">
              {saving ? "Saving..." : "Update Status"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><User className="h-5 w-5" /> Customer</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p className="font-semibold text-lg">{order.customerName}</p>
          <p className="flex items-center gap-2 text-slate-600"><Phone className="h-4 w-4" /> {order.customerPhone}</p>
          {order.customer && (
            <p className="text-slate-500">
              {order.customer.orderCount} orders · {formatCurrency(order.customer.totalSpent)} total spent
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <Badge variant={paymentBadge(order.paymentMethod)}>
              <CreditCard className="mr-1 h-3 w-3" />
              {paymentMethodLabel(order.paymentMethod)}
            </Badge>
            <Badge variant={statusBadge(order.paymentStatus)}>{paymentStatusLabel(order.paymentStatus)}</Badge>
            <Badge variant={statusBadge(order.fulfillmentStatus)}>{fulfillmentStatusLabel(order.fulfillmentStatus)}</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Package className="h-5 w-5" /> Items Purchased</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {order.items.map((item) => (
            <div key={item.id} className="flex gap-3 rounded-xl border border-slate-100 p-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.imageUrl} alt={item.productName} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-slate-300"><Package className="h-6 w-6" /></div>
                )}
              </div>
              <div className="flex flex-1 justify-between gap-2">
                <div>
                  <p className="font-medium">{item.productName}</p>
                  <p className="text-xs text-slate-500">{item.designCode} · {item.color}/{item.size}</p>
                  <p className="text-sm text-slate-600 mt-1">Qty: {item.quantity} × {formatCurrency(item.unitPrice)}</p>
                </div>
                <p className="font-semibold">{formatCurrency(item.total)}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2 no-print">
        <Button variant="outline" onClick={handlePrint}><Printer className="h-4 w-4" /> Print</Button>
        <Button variant="outline" onClick={handleDownloadPDF}><Download className="h-4 w-4" /> PDF</Button>
        <Button onClick={handleWhatsApp} disabled={sending}>
          <MessageCircle className="h-4 w-4" />
          {sending ? "Sending..." : "WhatsApp"}
        </Button>
      </div>

      <div ref={receiptRef} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="text-center border-b border-dashed border-slate-200 pb-4">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-violet-600 text-xl font-bold text-white">F</div>
          <h2 className="text-lg font-bold text-slate-900">{shopName}</h2>
          <p className="text-xs text-slate-500">{order.receiptNumber}</p>
          <p className="text-xs text-slate-400">{formatDate(order.createdAt)}</p>
        </div>
        <div className="py-4 space-y-1 text-sm">
          <p><span className="text-slate-500">Customer:</span> {order.customerName}</p>
          <p><span className="text-slate-500">Phone:</span> {order.customerPhone}</p>
          <p><span className="text-slate-500">Salesperson:</span> {order.salesperson?.name}</p>
        </div>
        <div className="border-t border-dashed border-slate-200 py-4">
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between py-2 text-sm">
              <div>
                <p className="font-medium">{item.productName}</p>
                <p className="text-xs text-slate-500">{item.color}/{item.size} x{item.quantity}</p>
              </div>
              <p className="font-medium">{formatCurrency(item.total)}</p>
            </div>
          ))}
        </div>
        <div className="border-t border-dashed border-slate-200 pt-4 space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span>{formatCurrency(order.subtotal)}</span></div>
          {order.discount > 0 && (
            <div className="flex justify-between text-emerald-600"><span>Discount</span><span>-{formatCurrency(order.discount)}</span></div>
          )}
          <div className="flex justify-between text-lg font-bold pt-2"><span>Total</span><span>{formatCurrency(order.total)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Amount Paid</span><span>{formatCurrency(order.amountPaid)}</span></div>
          {balance > 0 && (
            <div className="flex justify-between text-red-600"><span>Balance</span><span>{formatCurrency(balance)}</span></div>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Badge variant={paymentBadge(order.paymentMethod)}>{paymentMethodLabel(order.paymentMethod)}</Badge>
            <Badge variant={statusBadge(order.paymentStatus)}>{paymentStatusLabel(order.paymentStatus)}</Badge>
            <Badge variant={statusBadge(order.fulfillmentStatus)}>{fulfillmentStatusLabel(order.fulfillmentStatus)}</Badge>
          </div>
        </div>
      </div>
    </div>
  );
}
