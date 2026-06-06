import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getOrders, getSalesAnalytics } from "@/services/order.service";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const period = (searchParams.get("period") as "day" | "week" | "month") || "day";

  const [orders, analytics] = await Promise.all([
    getOrders({ limit: 50 }),
    getSalesAnalytics(period),
  ]);

  return NextResponse.json({ orders, analytics });
}
