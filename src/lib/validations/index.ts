import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const userSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Invalid email"),
  password: z.string().min(6).optional(),
  role: z.enum(["ADMIN", "MANAGER", "SALESPERSON", "STOREKEEPER"]),
  phone: z.string().optional(),
});

export const supplierSchema = z.object({
  name: z.string().min(2),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().optional(),
  notes: z.string().optional(),
});

export const productSchema = z.object({
  name: z.string().min(2),
  designCode: z.string().min(2),
  description: z.string().optional(),
  categoryId: z.string().optional(),
  supplierId: z.string().optional(),
  imageUrl: z.string().optional(),
  barcode: z.string().optional(),
});

export const variantSchema = z.object({
  productId: z.string().uuid(),
  color: z.string().min(1),
  size: z.string().min(1),
  buyingPrice: z.coerce.number().positive(),
  sellingPrice: z.coerce.number().positive(),
  lowStockThreshold: z.coerce.number().int().min(0).default(5),
  imageUrl: z.string().optional(),
});

export const goodsInSchema = z.object({
  variantId: z.string().uuid().optional(),
  productName: z.string().min(2).optional(),
  designCode: z.string().min(2).optional(),
  color: z.string().min(1).optional(),
  size: z.string().min(1).optional(),
  buyingPrice: z.coerce.number().positive(),
  sellingPrice: z.coerce.number().positive().optional(),
  quantity: z.coerce.number().int().positive(),
  supplierId: z.string().uuid().optional(),
  notes: z.string().optional(),
  imageBase64: z.string().optional(),
  imageMimeType: z.string().optional(),
});

export const goodsOutSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.coerce.number().int().positive(),
  destination: z.enum(["SHOP", "CUSTOMER_ORDER", "DAMAGE_LOSS"]),
  notes: z.string().optional(),
});

export const shopTransferSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.coerce.number().int().positive(),
  direction: z.enum(["TO_SHOP", "TO_STORE"]),
  notes: z.string().optional(),
});

export const customerSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(10),
  email: z.string().email().optional().or(z.literal("")),
  notes: z.string().optional(),
});

export const orderItemSchema = z.object({
  variantId: z.string().uuid(),
  quantity: z.coerce.number().int().positive(),
  unitPrice: z.coerce.number().positive().optional(),
});

export const orderSchema = z.object({
  customerName: z.string().min(2),
  customerPhone: z.string().min(10),
  customerId: z.string().uuid().optional(),
  items: z.array(orderItemSchema).min(1),
  discount: z.coerce.number().min(0).default(0),
  paymentMethod: z.enum(["CASH", "MPESA", "EQUITY_BANK"]),
  paymentStatus: z.enum(["NOT_PAID", "PAID_HALF", "PAID", "REFUNDED"]).default("PAID"),
  fulfillmentStatus: z.enum(["NOT_TAKEN", "TAKEN"]).default("NOT_TAKEN"),
  amountPaid: z.coerce.number().min(0).optional(),
  notes: z.string().optional(),
});

export const updateOrderStatusSchema = z.object({
  paymentStatus: z.enum(["NOT_PAID", "PAID_HALF", "PAID", "REFUNDED"]).optional(),
  fulfillmentStatus: z.enum(["NOT_TAKEN", "TAKEN"]).optional(),
  amountPaid: z.coerce.number().min(0).optional(),
});

export const whatsAppMessageSchema = z.object({
  phone: z.string().min(10),
  message: z.string().min(1),
  customerId: z.string().uuid().optional(),
  mediaUrl: z.string().optional(),
  mediaType: z.string().optional(),
});

export const bulkMessageSchema = z.object({
  customerIds: z.array(z.string().uuid()).min(1),
  message: z.string().min(1),
  mediaUrl: z.string().optional(),
  mediaType: z.string().optional(),
});

export const searchSchema = z.object({
  q: z.string().optional(),
  type: z
    .enum(["all", "products", "orders", "customers", "receipts", "inventory"])
    .default("all"),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  userId: z.string().uuid().optional(),
  paymentMethod: z.enum(["CASH", "MPESA", "EQUITY_BANK"]).optional(),
  categoryId: z.string().uuid().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type UserInput = z.infer<typeof userSchema>;
export type GoodsInInput = z.infer<typeof goodsInSchema>;
export type GoodsOutInput = z.infer<typeof goodsOutSchema>;
export type ShopTransferInput = z.infer<typeof shopTransferSchema>;
export type CustomerInput = z.infer<typeof customerSchema>;
export type OrderInput = z.infer<typeof orderSchema>;
export type WhatsAppMessageInput = z.infer<typeof whatsAppMessageSchema>;
