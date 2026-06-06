"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { MessageCircle, Send, RefreshCw, QrCode, CheckCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge, statusBadge } from "@/components/ui/badge";
import { LoadingSpinner } from "@/components/ui/loading";
import { formatDate } from "@/lib/utils";
import { sendWhatsAppAction, initWhatsAppAction, sendBulkWhatsAppAction } from "@/actions";

interface WhatsAppStatus {
  isReady: boolean;
  qrCode: string | null;
}

interface Message {
  id: string;
  phone: string;
  message: string;
  status: string;
  createdAt: string;
  customer?: { name: string };
}

interface Customer {
  id: string;
  name: string;
  phone: string;
}

export default function WhatsAppPage() {
  const [status, setStatus] = useState<WhatsAppStatus | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"connect" | "send" | "bulk" | "history">("connect");
  const [submitting, setSubmitting] = useState(false);
  const [selectedCustomers, setSelectedCustomers] = useState<string[]>([]);

  const loadData = () => {
    Promise.all([
      fetch("/api/whatsapp").then((r) => r.json()),
      fetch("/api/customers").then((r) => r.json()),
    ]).then(([wa, cust]) => {
      setStatus(wa.status);
      setMessages(wa.messages ?? []);
      setCustomers(cust.customers ?? []);
    }).finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(() => {
      if (!status?.isReady) loadData();
    }, 5000);
    return () => clearInterval(interval);
  }, [status?.isReady]);

  async function handleConnect() {
    setSubmitting(true);
    const result = await initWhatsAppAction();
    setSubmitting(false);
    if (result.error) toast.error(result.error);
    else {
      toast.success("WhatsApp initializing...");
      loadData();
    }
  }

  async function handleSend(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    const formData = new FormData(e.currentTarget);
    const result = await sendWhatsAppAction({
      phone: formData.get("phone") as string,
      message: formData.get("message") as string,
      mediaUrl: (formData.get("mediaUrl") as string) || undefined,
    });
    setSubmitting(false);
    if (result.error) toast.error(result.error);
    else {
      toast.success("Message sent!");
      (e.target as HTMLFormElement).reset();
      loadData();
    }
  }

  async function handleBulkSend(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (selectedCustomers.length === 0) {
      toast.error("Select at least one customer");
      return;
    }
    setSubmitting(true);
    const formData = new FormData(e.currentTarget);
    const result = await sendBulkWhatsAppAction({
      customerIds: selectedCustomers,
      message: formData.get("message") as string,
      mediaUrl: (formData.get("mediaUrl") as string) || undefined,
    });
    setSubmitting(false);
    if (result.error) toast.error(result.error);
    else {
      toast.success(`Sent to ${result.data?.filter((r: { success: boolean }) => r.success).length} customers`);
      loadData();
    }
  }

  if (loading) return <div className="flex h-64 items-center justify-center"><LoadingSpinner /></div>;

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">WhatsApp</h1>
        <p className="text-sm text-slate-500">Send receipts, promotions & messages</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["connect", "send", "bulk", "history"] as const).map((t) => (
          <Button key={t} variant={tab === t ? "default" : "outline"} size="sm" onClick={() => setTab(t)} className="capitalize">
            {t}
          </Button>
        ))}
      </div>

      {tab === "connect" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5" />
              WhatsApp Connection
              {status?.isReady ? (
                <Badge variant="success"><CheckCircle className="h-3 w-3 mr-1" /> Connected</Badge>
              ) : (
                <Badge variant="warning"><XCircle className="h-3 w-3 mr-1" /> Disconnected</Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!status?.isReady && (
              <>
                <Button onClick={handleConnect} disabled={submitting}>
                  <RefreshCw className={`h-4 w-4 ${submitting ? "animate-spin" : ""}`} />
                  {submitting ? "Connecting..." : "Connect WhatsApp"}
                </Button>
                {status?.qrCode && (
                  <div className="flex flex-col items-center gap-3 rounded-xl bg-slate-50 p-6">
                    <QrCode className="h-6 w-6 text-slate-400" />
                    <p className="text-sm text-slate-600">Scan with WhatsApp on your phone</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={status.qrCode} alt="WhatsApp QR Code" className="h-64 w-64 rounded-xl" />
                  </div>
                )}
              </>
            )}
            {status?.isReady && (
              <div className="rounded-xl bg-emerald-50 p-6 text-center">
                <CheckCircle className="mx-auto h-12 w-12 text-emerald-500" />
                <p className="mt-2 font-medium text-emerald-800">WhatsApp is connected and ready</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "send" && (
        <Card>
          <CardHeader><CardTitle>Send Message</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleSend} className="space-y-4">
              <div className="space-y-2">
                <Label>Phone Number</Label>
                <Input name="phone" placeholder="0712345678" required />
              </div>
              <div className="space-y-2">
                <Label>Message</Label>
                <Textarea name="message" required rows={4} />
              </div>
              <div className="space-y-2">
                <Label>Media URL (optional)</Label>
                <Input name="mediaUrl" placeholder="https://..." />
              </div>
              <Button type="submit" disabled={submitting || !status?.isReady}>
                <Send className="h-4 w-4" /> {submitting ? "Sending..." : "Send Message"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === "bulk" && (
        <Card>
          <CardHeader><CardTitle>Bulk Message</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleBulkSend} className="space-y-4">
              <div className="space-y-2">
                <Label>Select Customers</Label>
                <div className="max-h-48 overflow-y-auto space-y-2 rounded-xl border p-3">
                  {customers.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedCustomers.includes(c.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedCustomers([...selectedCustomers, c.id]);
                          else setSelectedCustomers(selectedCustomers.filter((id) => id !== c.id));
                        }}
                        className="rounded"
                      />
                      <span className="text-sm">{c.name} ({c.phone})</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Message</Label>
                <Textarea name="message" required rows={4} />
              </div>
              <div className="space-y-2">
                <Label>Media URL (optional)</Label>
                <Input name="mediaUrl" />
              </div>
              <Button type="submit" disabled={submitting || !status?.isReady}>
                <Send className="h-4 w-4" /> Send to {selectedCustomers.length} customers
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === "history" && (
        <div className="space-y-3">
          {messages.length === 0 ? (
            <p className="text-center text-sm text-slate-400 py-8">No messages yet</p>
          ) : (
            messages.map((msg) => (
              <Card key={msg.id} className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-medium text-slate-900">{msg.customer?.name ?? msg.phone}</p>
                    <p className="text-sm text-slate-600 line-clamp-2">{msg.message}</p>
                    <p className="text-xs text-slate-400 mt-1">{formatDate(msg.createdAt)}</p>
                  </div>
                  <Badge variant={statusBadge(msg.status)}>{msg.status}</Badge>
                </div>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
