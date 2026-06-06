"use client";

import { useEffect, useState } from "react";
import { Package } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";

interface DesignInfo {
  id: string;
  name: string;
  designCode: string;
  description: string | null;
  hasImage: boolean;
  imageUrl: string | null;
  category: { name: string } | null;
  supplier: { name: string } | null;
  variants: {
    id: string;
    color: string;
    size: string;
    storeQuantity: number;
    shopQuantity: number;
    buyingPrice: number;
    sellingPrice: number;
  }[];
}

export function DesignPreview({ designCode }: { designCode: string }) {
  const [design, setDesign] = useState<DesignInfo | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (designCode.length < 2) {
      setDesign(null);
      return;
    }
    const timer = setTimeout(() => {
      setLoading(true);
      fetch(`/api/products/design?code=${encodeURIComponent(designCode)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then(setDesign)
        .finally(() => setLoading(false));
    }, 400);
    return () => clearTimeout(timer);
  }, [designCode]);

  if (designCode.length < 2) return null;
  if (loading) return <p className="text-sm text-slate-400">Looking up design...</p>;
  if (!design) return null;

  return (
    <Card className="border-violet-200 bg-violet-50/30">
      <CardContent className="p-4">
        <div className="flex gap-4">
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-white">
            {design.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={design.imageUrl} alt={design.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-300">
                <Package className="h-8 w-8" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-slate-900">{design.name}</p>
            <p className="text-sm text-violet-600">{design.designCode}</p>
            {design.description && <p className="mt-1 text-xs text-slate-500">{design.description}</p>}
            <div className="mt-2 flex flex-wrap gap-1">
              {design.category && <Badge variant="secondary">{design.category.name}</Badge>}
              {design.supplier && <Badge variant="outline">{design.supplier.name}</Badge>}
            </div>
            <p className="mt-2 text-xs text-slate-500">{design.variants.length} existing variant(s)</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {design.variants.slice(0, 4).map((v) => (
                <span key={v.id} className="rounded-lg bg-white px-2 py-1 text-xs text-slate-600">
                  {v.color}/{v.size}: {v.storeQuantity + v.shopQuantity} in stock
                </span>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
