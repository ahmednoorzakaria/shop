"use client";

import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { LoadingSpinner } from "@/components/ui/loading";
import { formatCurrency } from "@/lib/utils";

export default function ReportsPage() {
  const [reportType, setReportType] = useState("sales");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadReport() {
    setLoading(true);
    const params = new URLSearchParams({ type: reportType });
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);

    const res = await fetch(`/api/reports?${params}`);
    const json = await res.json();
    setData(json);
    setLoading(false);
  }

  useEffect(() => {
    loadReport();
  }, [reportType]);

  function downloadCSV() {
    const params = new URLSearchParams({ type: reportType, format: "csv" });
    if (dateFrom) params.set("dateFrom", dateFrom);
    if (dateTo) params.set("dateTo", dateTo);
    window.open(`/api/reports?${params}`, "_blank");
  }

  const summary = data?.summary as Record<string, number> | undefined;

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Reports</h1>
        <p className="text-sm text-slate-500">Generate and export business reports</p>
      </div>

      <Card>
        <CardContent className="p-5">
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-2">
              <Label>Report Type</Label>
              <Select value={reportType} onChange={(e) => setReportType(e.target.value)}>
                <option value="sales">Sales Report</option>
                <option value="inventory">Inventory Report</option>
                <option value="profit">Profit Report</option>
                <option value="activity">Activity Report</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>From</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>To</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
            <div className="flex items-end gap-2">
              <Button onClick={loadReport} disabled={loading} className="flex-1">
                {loading ? "Loading..." : "Generate"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex gap-2">
        <Button variant="outline" onClick={downloadCSV}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      {loading ? (
        <div className="flex h-32 items-center justify-center"><LoadingSpinner /></div>
      ) : summary ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Object.entries(summary).map(([key, value]) => (
            <Card key={key} className="p-4">
              <p className="text-xs text-slate-500 capitalize">{key.replace(/([A-Z])/g, " $1")}</p>
              <p className="text-xl font-bold text-slate-900">
                {typeof value === "number" && key.toLowerCase().includes("value") || key.toLowerCase().includes("revenue") || key.toLowerCase().includes("profit") || key.toLowerCase().includes("cost") || key.toLowerCase().includes("average")
                  ? formatCurrency(value)
                  : typeof value === "number" && key.includes("margin")
                  ? `${value.toFixed(1)}%`
                  : value}
              </p>
            </Card>
          ))}
        </div>
      ) : data && reportType === "profit" ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card className="p-4">
            <p className="text-xs text-slate-500">Revenue</p>
            <p className="text-xl font-bold">{formatCurrency((data as { revenue: number }).revenue)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Cost</p>
            <p className="text-xl font-bold">{formatCurrency((data as { cost: number }).cost)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Profit</p>
            <p className="text-xl font-bold text-emerald-600">{formatCurrency((data as { profit: number }).profit)}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Margin</p>
            <p className="text-xl font-bold">{(data as { margin: number }).margin?.toFixed(1)}%</p>
          </Card>
        </div>
      ) : null}

      {data && "orders" in data && (
        <Card>
          <CardHeader><CardTitle>Orders ({(data.orders as unknown[]).length})</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-slate-500">
                    <th className="pb-2 pr-4">Receipt</th>
                    <th className="pb-2 pr-4">Customer</th>
                    <th className="pb-2 pr-4">Total</th>
                    <th className="pb-2">Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.orders as { receiptNumber: string; customerName: string; total: string; paymentMethod: string }[]).slice(0, 20).map((o, i) => (
                    <tr key={i} className="border-b border-slate-50">
                      <td className="py-2 pr-4 font-medium">{o.receiptNumber}</td>
                      <td className="py-2 pr-4">{o.customerName}</td>
                      <td className="py-2 pr-4">{formatCurrency(Number(o.total))}</td>
                      <td className="py-2">{o.paymentMethod}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
