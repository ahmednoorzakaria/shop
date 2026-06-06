export type {
  UserRole,
  PaymentMethod,
  PaymentStatus,
  InventoryTransactionType,
  StockDestination,
  WhatsAppMessageStatus,
  NotificationType,
} from "@prisma/client";

export interface ApiResponse<T = unknown> {
  success?: boolean;
  data?: T;
  error?: string;
}

export interface DashboardStats {
  todaySales: {
    totalRevenue: number;
    orderCount: number;
    topProducts: Array<{ name: string; quantity: number; revenue: number }>;
  };
  inventory: {
    totalStoreQty: number;
    totalShopQty: number;
    totalValue: number;
    lowStockCount: number;
  };
}
