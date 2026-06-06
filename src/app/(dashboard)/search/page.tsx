"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Input, Select } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge, paymentBadge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/lib/utils";
import Link from "next/link";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [results, setResults] = useState<{
    products: { id: string; name: string; designCode: string; variants: { color: string; size: string }[] }[];
    orders: { id: string; receiptNumber: string; customerName: string; total: string; paymentMethod: string; createdAt: string }[];
    customers: { id: string; name: string; phone: string; totalSpent: string }[];
    inventory: { id: string; type: string; quantity: number; createdAt: string; variant: { product: { name: string } }; user: { name: string } }[];
  } | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSearch(q: string) {
    setQuery(q);
    if (q.length < 2) {
      setResults(null);
      return;
    }
    setLoading(true);
    const params = new URLSearchParams({ type: "search", q, searchType: type });
    const res = await fetch(`/api/reports?${params}`);
    const data = await res.json();
    setResults(data);
    setLoading(false);
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Search</h1>
        <p className="text-sm text-slate-500">Find products, orders, customers & more</p>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            className="pl-10"
            placeholder="Search..."
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
          />
        </div>
        <Select value={type} onChange={(e) => setType(e.target.value)} className="w-40">
          <option value="all">All</option>
          <option value="products">Products</option>
          <option value="orders">Orders</option>
          <option value="customers">Customers</option>
          <option value="inventory">Inventory</option>
        </Select>
      </div>

      {loading && <p className="text-center text-sm text-slate-400">Searching...</p>}

      {results && (
        <div className="space-y-6">
          {results.products?.length > 0 && (
            <section>
              <h2 className="mb-3 font-semibold text-slate-900">Products ({results.products.length})</h2>
              <div className="space-y-2">
                {results.products.map((p) => (
                  <Card key={p.id} className="p-3">
                    <p className="font-medium">{p.name}</p>
                    <p className="text-xs text-slate-500">{p.designCode} · {p.variants?.length} variants</p>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {results.orders?.length > 0 && (
            <section>
              <h2 className="mb-3 font-semibold text-slate-900">Orders ({results.orders.length})</h2>
              <div className="space-y-2">
                {results.orders.map((o) => (
                  <Link key={o.id} href={`/orders/${o.id}`}>
                    <Card className="p-3 hover:bg-slate-50">
                      <div className="flex justify-between">
                        <div>
                          <p className="font-medium">{o.receiptNumber}</p>
                          <p className="text-xs text-slate-500">{o.customerName}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">{formatCurrency(Number(o.total))}</p>
                          <Badge variant={paymentBadge(o.paymentMethod)}>{o.paymentMethod}</Badge>
                        </div>
                      </div>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.customers?.length > 0 && (
            <section>
              <h2 className="mb-3 font-semibold text-slate-900">Customers ({results.customers.length})</h2>
              <div className="space-y-2">
                {results.customers.map((c) => (
                  <Card key={c.id} className="p-3">
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-slate-500">{c.phone} · {formatCurrency(Number(c.totalSpent))}</p>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {results.inventory?.length > 0 && (
            <section>
              <h2 className="mb-3 font-semibold text-slate-900">Inventory Logs ({results.inventory.length})</h2>
              <div className="space-y-2">
                {results.inventory.map((log) => (
                  <Card key={log.id} className="p-3">
                    <p className="font-medium">{log.variant?.product?.name}</p>
                    <p className="text-xs text-slate-500">
                      {log.type} · Qty: {log.quantity} · {log.user?.name} · {formatDate(log.createdAt)}
                    </p>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {!results.products?.length && !results.orders?.length && !results.customers?.length && !results.inventory?.length && (
            <p className="text-center text-sm text-slate-400 py-8">No results found</p>
          )}
        </div>
      )}
    </div>
  );
}
