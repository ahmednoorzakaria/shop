import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const product = await db.product.findFirst({
    where: { id, deletedAt: null },
    select: { imageData: true, imageMimeType: true },
  });

  if (!product?.imageData) {
    return new NextResponse(null, { status: 404 });
  }

  return new NextResponse(product.imageData, {
    headers: {
      "Content-Type": product.imageMimeType || "image/jpeg",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
