import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getProductByDesignCode } from "@/services/product.service";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.json({ error: "Design code required" }, { status: 400 });
  }

  const product = await getProductByDesignCode(code);
  if (!product) {
    return NextResponse.json({ error: "Design not found" }, { status: 404 });
  }

  return NextResponse.json(product);
}
