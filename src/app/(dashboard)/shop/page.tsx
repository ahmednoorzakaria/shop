"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Store, ArrowRightLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LoadingSpinner, EmptyState } from "@/components/ui/loading";
import { formatCurrency } from "@/lib/utils";
import { shopTransferAction } from "@/actions";

interface Variant {
  id: string;
  sku: string;
  color: string;
  size: string;
  storeQuantity: number;
  shopQuantity: number;
  sellingPrice: string;
  product: { name: string; designCode: string; category?: { name: string } };
}

export default function ShopPage() {
  const [variants, setVariants] = useState<Variant[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTransfer, setShowTransfer] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = () => {
    fetch("/api/inventory")
      .then((r) => r.json())
      .then((d) => setVariants(d.summary?.variants?.filter((v: Variant) => v.shopQuantity > 0 || v.storeQuantity > 0) ?? []))
      .finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  async function handleTransfer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    const formData = new FormData(e.currentTarget);
    const result = await shopTransferAction(formData);
    setSubmitting(false);
    if (result.error) toast.error(result.error);
    else {
      toast.success("Transfer completed");
      setShowTransfer(false);
      loadData();
    }
  }

  const shopVariants = variants.filter((v) => v.shopQuantity > 0);
  const totalShopQty = shopVariants.reduce((s, v) => s + v.shopQuantity, 0);
  const totalShopValue = shopVariants.reduce((s, v) => s + v.shopQuantity * Number(v.sellingPrice), 0);

  if (loading) return <div className="flex h-64 items-center justify-center"><LoadingSpinner /></div>;

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Shop Stock</h1>
          <p className="text-sm text-slate-500">
            {totalShopQty} items · Value: {formatCurrency(totalShopValue)}
          </p>
        </div>
        <Button onClick={() => setShowTransfer(!showTransfer)}>
          <ArrowRightLeft className="h-4 w-4" /> Transfer Stock
        </Button>
      </div>

      {showTransfer && (
        <Card>
          <CardHeader><CardTitle>Transfer Stock</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleTransfer} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label>Product</Label>
                <Select name="variantId" required>
                  <option value="">Select...</option>
                  {variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.product.name} ({v.color}/{v.size}) - Store: {v.storeQuantity}, Shop: {v.shopQuantity}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Direction</Label>
                <Select name="direction" required>
                  <option value="TO_SHOP">Store → Shop</option>
                  <option value="TO_STORE">Shop → Store</option>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Quantity</Label>
                <Input name="quantity" type="number" min="1" required />
              </div>
              <Button type="submit" disabled={submitting} className="sm:col-span-2">
                {submitting ? "Transferring..." : "Complete Transfer"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {shopVariants.length === 0 ? (
        <EmptyState
          title="No shop stock"
          description="Transfer items from store to shop to start selling"
          action={<Button onClick={() => setShowTransfer(true)}>Transfer Stock</Button>}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shopVariants.map((v) => (
            <Card key={v.id} className="overflow-hidden">
              <div className="bg-gradient-to-br from-violet-500 to-purple-600 p-4 text-white">
                <Store className="h-6 w-6 opacity-80" />
                <p className="mt-2 font-semibold">{v.product.name}</p>
                <p className="text-sm opacity-80">{v.product.designCode}</p>
              </div>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-600">{v.color} / {v.size}</p>
                    <p className="text-lg font-bold text-slate-900">{formatCurrency(Number(v.sellingPrice))}</p>
                  </div>
                  <Badge variant={v.shopQuantity <= 3 ? "warning" : "success"} className="text-base px-3 py-1">
                    {v.shopQuantity} left
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
