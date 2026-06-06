import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "bg-violet-100 text-violet-700",
        secondary: "bg-slate-100 text-slate-700",
        success: "bg-emerald-100 text-emerald-700",
        warning: "bg-amber-100 text-amber-700",
        destructive: "bg-red-100 text-red-700",
        outline: "border border-slate-200 text-slate-700",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof badgeVariants>) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function paymentBadge(method: string) {
  const variants: Record<string, "default" | "success" | "secondary"> = {
    CASH: "success",
    MPESA: "default",
    EQUITY_BANK: "secondary",
  };
  return variants[method] || "secondary";
}

export function paymentMethodLabel(method: string) {
  const labels: Record<string, string> = {
    CASH: "Cash",
    MPESA: "M-Pesa",
    EQUITY_BANK: "Equity Bank",
  };
  return labels[method] || method;
}

export function paymentStatusLabel(status: string) {
  const labels: Record<string, string> = {
    NOT_PAID: "Not Paid",
    PAID_HALF: "Paid Half",
    PAID: "Paid",
    REFUNDED: "Refunded",
  };
  return labels[status] || status;
}

export function fulfillmentStatusLabel(status: string) {
  const labels: Record<string, string> = {
    NOT_TAKEN: "Not Taken",
    TAKEN: "Taken",
  };
  return labels[status] || status;
}

export function statusBadge(status: string) {
  const variants: Record<string, "success" | "warning" | "destructive" | "secondary"> = {
    PAID: "success",
    NOT_PAID: "destructive",
    PAID_HALF: "warning",
    REFUNDED: "destructive",
    TAKEN: "success",
    NOT_TAKEN: "warning",
    SENT: "success",
    FAILED: "destructive",
    DELIVERED: "success",
  };
  return variants[status] || "secondary";
}
