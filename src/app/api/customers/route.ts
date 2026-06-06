import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getCustomers } from "@/services/customer.service";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("q") ?? undefined;

  const customers = await getCustomers(search);
  return NextResponse.json({ customers });
}
