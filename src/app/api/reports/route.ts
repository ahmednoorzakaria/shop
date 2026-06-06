import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  generateSalesReport,
  generateInventoryReport,
  generateProfitReport,
  generateActivityReport,
  globalSearch,
  exportToCSV,
} from "@/services/report.service";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "sales";
  const format = searchParams.get("format");
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");

  const from = dateFrom ? new Date(dateFrom) : undefined;
  const to = dateTo ? new Date(dateTo) : undefined;

  if (type === "search") {
    const q = searchParams.get("q") ?? undefined;
    const results = await globalSearch({ q, type: searchParams.get("searchType") ?? "all" });
    return NextResponse.json(results);
  }

  let data: unknown;

  switch (type) {
    case "inventory":
      data = await generateInventoryReport();
      break;
    case "profit":
      data = await generateProfitReport(
        from ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        to ?? new Date()
      );
      break;
    case "activity":
      data = await generateActivityReport(from, to);
      break;
    default:
      data = await generateSalesReport({ dateFrom: from, dateTo: to });
  }

  if (format === "csv" && data && typeof data === "object" && "orders" in data) {
    const report = data as { orders: Record<string, unknown>[] };
    const csvData = report.orders.map((o) => ({
      receipt: o.receiptNumber,
      customer: o.customerName,
      total: o.total,
      payment: o.paymentMethod,
      date: o.createdAt,
    }));
    const { csv, filename } = exportToCSV(csvData, `sales-report-${Date.now()}`);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  return NextResponse.json(data);
}
