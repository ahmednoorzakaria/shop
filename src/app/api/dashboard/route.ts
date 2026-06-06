import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getDashboardData, getRevenueChartData } from "@/services/dashboard.service";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [dashboard, chartData] = await Promise.all([
    getDashboardData(),
    getRevenueChartData(30),
  ]);

  return NextResponse.json({ ...dashboard, chartData });
}
