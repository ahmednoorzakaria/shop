import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export default function SettingsPage() {
  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">Manage shop configuration</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Shop Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between border-b border-slate-100 pb-2">
            <span className="text-slate-500">Shop Name</span>
            <span className="font-medium">{process.env.NEXT_PUBLIC_SHOP_NAME || "Fashion Shop"}</span>
          </div>
          <div className="flex justify-between border-b border-slate-100 pb-2">
            <span className="text-slate-500">Phone</span>
            <span className="font-medium">{process.env.NEXT_PUBLIC_SHOP_PHONE || "+254700000000"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Address</span>
            <span className="font-medium">{process.env.NEXT_PUBLIC_SHOP_ADDRESS || "Nairobi, Kenya"}</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Environment</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500">
            Configure shop settings via environment variables. See <code className="text-violet-600">.env.example</code> for all options.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
