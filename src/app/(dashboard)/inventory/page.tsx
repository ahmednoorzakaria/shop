"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Plus, Package, ArrowDownToLine, ArrowUpFromLine, ChevronRight, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LoadingSpinner, EmptyState } from "@/components/ui/loading";
import { DesignPreview } from "@/components/inventory/design-preview";
import { formatCurrency } from "@/lib/utils";
import { goodsInAction, goodsOutAction } from "@/actions";

interface Variant {
  id: string;
  sku: string;
  color: string;
  size: string;
  storeQuantity: number;
  shopQuantity: number;
  buyingPrice: string;
  sellingPrice: string;
  product: { id: string; name: string; designCode: string; imageData?: unknown };
}

export default function InventoryPage() {
  const [data, setData] = useState<{ summary: { variants: Variant[]; totalValue: number; lowStock: Variant[] }; history: unknown[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"stock" | "goods-in" | "goods-out">("stock");
  const [submitting, setSubmitting] = useState(false);
  const [designCode, setDesignCode] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>("");

  const loadData = () => {
    fetch("/api/inventory")
      .then((r) => r.json())
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }
    setImageMimeType(file.type);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  }

  async function handleGoodsIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    const formData = new FormData(e.currentTarget);
    if (imagePreview) {
      formData.set("imageBase64", imagePreview);
      formData.set("imageMimeType", imageMimeType);
    }
    const result = await goodsInAction(formData);
    setSubmitting(false);
    if (result.error) toast.error(result.error);
    else {
      toast.success("Stock recorded successfully");
      (e.target as HTMLFormElement).reset();
      setDesignCode("");
      setImagePreview(null);
      setTab("stock");
      loadData();
    }
  }

  async function handleGoodsOut(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    const formData = new FormData(e.currentTarget);
    const result = await goodsOutAction(formData);
    setSubmitting(false);
    if (result.error) toast.error(result.error);
    else {
      toast.success("Goods out recorded");
      (e.target as HTMLFormElement).reset();
      setTab("stock");
      loadData();
    }
  }

  if (loading) return <div className="flex h-64 items-center justify-center"><LoadingSpinner /></div>;

  const variants = data?.summary?.variants ?? [];

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Inventory</h1>
          <p className="text-sm text-slate-500">
            Store value: {formatCurrency(data?.summary?.totalValue ?? 0)}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant={tab === "stock" ? "default" : "outline"} onClick={() => setTab("stock")}>
            <Package className="h-4 w-4" /> Stock
          </Button>
          <Button variant={tab === "goods-in" ? "default" : "outline"} onClick={() => setTab("goods-in")}>
            <ArrowDownToLine className="h-4 w-4" /> Goods In
          </Button>
          <Button variant={tab === "goods-out" ? "default" : "outline"} onClick={() => setTab("goods-out")}>
            <ArrowUpFromLine className="h-4 w-4" /> Goods Out
          </Button>
        </div>
      </div>

      {tab === "goods-in" && (
        <Card>
          <CardHeader><CardTitle>Record Goods In</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleGoodsIn} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Product Name</Label>
                <Input name="productName" placeholder="Summer Dress" required />
              </div>
              <div className="space-y-2">
                <Label>Design Code</Label>
                <Input
                  name="designCode"
                  placeholder="DRS-001"
                  required
                  value={designCode}
                  onChange={(e) => setDesignCode(e.target.value.toUpperCase())}
                />
              </div>
              {designCode.length >= 2 && (
                <div className="sm:col-span-2">
                  <DesignPreview designCode={designCode} />
                </div>
              )}
              <div className="space-y-2">
                <Label>Color</Label>
                <Input name="color" placeholder="Red" required />
              </div>
              <div className="space-y-2">
                <Label>Size</Label>
                <Input name="size" placeholder="M" required />
              </div>
              <div className="space-y-2">
                <Label>Quantity</Label>
                <Input name="quantity" type="number" min="1" required />
              </div>
              <div className="space-y-2">
                <Label>Buying Price (KES)</Label>
                <Input name="buyingPrice" type="number" min="0" step="0.01" required />
              </div>
              <div className="space-y-2">
                <Label>Selling Price (KES)</Label>
                <Input name="sellingPrice" type="number" min="0" step="0.01" />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Product Image (stored in database)</Label>
                <Input type="file" accept="image/*" onChange={handleImageChange} />
                {imagePreview && (
                  <div className="mt-2 h-32 w-32 overflow-hidden rounded-xl border">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imagePreview} alt="Preview" className="h-full w-full object-cover" />
                  </div>
                )}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Notes</Label>
                <Input name="notes" placeholder="Optional notes" />
              </div>
              <Button type="submit" disabled={submitting} className="sm:col-span-2">
                {submitting ? "Saving..." : "Record Goods In"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === "goods-out" && (
        <Card>
          <CardHeader><CardTitle>Record Goods Out</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleGoodsOut} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label>Product Variant</Label>
                <Select name="variantId" required>
                  <option value="">Select product...</option>
                  {variants.filter(v => v.storeQuantity > 0).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.product.name} ({v.color}/{v.size}) - {v.storeQuantity} in store
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Quantity</Label>
                <Input name="quantity" type="number" min="1" required />
              </div>
              <div className="space-y-2">
                <Label>Destination</Label>
                <Select name="destination" required>
                  <option value="SHOP">Transfer to Shop</option>
                  <option value="CUSTOMER_ORDER">Customer Order</option>
                  <option value="DAMAGE_LOSS">Damage/Loss</option>
                </Select>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Notes</Label>
                <Input name="notes" />
              </div>
              <Button type="submit" disabled={submitting} className="sm:col-span-2">
                {submitting ? "Saving..." : "Record Goods Out"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {tab === "stock" && (
        <>
          {variants.length === 0 ? (
            <EmptyState title="No inventory" description="Record goods in to start tracking stock" action={<Button onClick={() => setTab("goods-in")}><Plus className="h-4 w-4" /> Add Stock</Button>} />
          ) : (
            <div className="grid gap-3">
              {variants.map((v) => (
                <Link key={v.id} href={`/inventory/${v.id}`}>
                  <Card className="p-4 transition-all hover:border-violet-200 hover:shadow-md active:scale-[0.99]">
                    <div className="flex items-center gap-3">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/images/variant/${v.id}`}
                          alt=""
                          className="h-full w-full object-cover"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                        />
                        <div className="flex h-full items-center justify-center text-slate-300">
                          <Package className="h-6 w-6" />
                        </div>
                      </div>
                      <div className="flex flex-1 items-start justify-between gap-3 min-w-0">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{v.product.name}</p>
                          <p className="text-xs text-slate-500">{v.product.designCode} · {v.sku}</p>
                          <p className="mt-1 text-sm text-slate-600">{v.color} / {v.size}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <Badge variant={v.storeQuantity + v.shopQuantity <= 5 ? "warning" : "success"}>
                              Store: {v.storeQuantity}
                            </Badge>
                            <p className="mt-1 text-sm text-slate-500">Shop: {v.shopQuantity}</p>
                            <p className="text-sm font-medium text-violet-600">{formatCurrency(Number(v.sellingPrice))}</p>
                          </div>
                          <ChevronRight className="h-5 w-5 text-slate-400" />
                        </div>
                      </div>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
