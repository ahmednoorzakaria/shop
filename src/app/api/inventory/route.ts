import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getInventorySummary, getInventoryHistory } from "@/services/inventory.service";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const variantId = searchParams.get("variantId") ?? undefined;

  const [summary, history] = await Promise.all([
    getInventorySummary(),
    getInventoryHistory(variantId),
  ]);

  const sanitizedSummary = {
    ...summary,
    variants: summary.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      storeQuantity: v.storeQuantity,
      shopQuantity: v.shopQuantity,
      buyingPrice: v.buyingPrice,
      sellingPrice: v.sellingPrice,
      product: {
        id: v.product.id,
        name: v.product.name,
        designCode: v.product.designCode,
      },
    })),
    lowStock: summary.lowStock.map((v) => ({
      id: v.id,
      sku: v.sku,
      color: v.color,
      size: v.size,
      storeQuantity: v.storeQuantity,
      shopQuantity: v.shopQuantity,
      product: {
        id: v.product.id,
        name: v.product.name,
        designCode: v.product.designCode,
      },
    })),
  };

  return NextResponse.json({ summary: sanitizedSummary, history });
}
