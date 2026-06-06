"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import {
  goodsInSchema,
  goodsOutSchema,
  shopTransferSchema,
  orderSchema,
  customerSchema,
  whatsAppMessageSchema,
  bulkMessageSchema,
} from "@/lib/validations";
import {
  recordGoodsIn,
  recordGoodsOut,
  transferShopStock,
} from "@/services/inventory.service";
import { createOrder } from "@/services/order.service";
import { createCustomer, updateCustomer } from "@/services/customer.service";
import {
  sendWhatsAppMessage,
  sendBulkWhatsAppMessages,
  sendOrderReceipt,
  initializeWhatsApp,
} from "@/services/whatsapp.service";
import { db } from "@/lib/db";

export async function goodsInAction(formData: FormData) {
  const user = await requireAuth();
  if (!hasPermission(user.role, "MANAGE_INVENTORY")) {
    return { error: "Permission denied" };
  }

  const raw = Object.fromEntries(formData.entries());
  const parsed = goodsInSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    const result = await recordGoodsIn(parsed.data, user.id);
    revalidatePath("/inventory");
    revalidatePath("/shop");
    return { success: true, data: result };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to record goods in" };
  }
}

export async function goodsOutAction(formData: FormData) {
  const user = await requireAuth();
  if (!hasPermission(user.role, "MANAGE_INVENTORY")) {
    return { error: "Permission denied" };
  }

  const raw = Object.fromEntries(formData.entries());
  const parsed = goodsOutSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    const result = await recordGoodsOut(parsed.data, user.id);
    revalidatePath("/inventory");
    revalidatePath("/shop");
    return { success: true, data: result };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to record goods out" };
  }
}

export async function shopTransferAction(formData: FormData) {
  const user = await requireAuth();
  if (!hasPermission(user.role, "MANAGE_SHOP")) {
    return { error: "Permission denied" };
  }

  const raw = Object.fromEntries(formData.entries());
  const parsed = shopTransferSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    await transferShopStock(parsed.data, user.id);
    revalidatePath("/shop");
    revalidatePath("/inventory");
    return { success: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Transfer failed" };
  }
}

export async function createOrderAction(data: unknown) {
  const user = await requireAuth();
  if (!hasPermission(user.role, "CREATE_ORDERS")) {
    return { error: "Permission denied" };
  }

  const parsed = orderSchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    const order = await createOrder(parsed.data, user.id);
    revalidatePath("/orders");
    revalidatePath("/shop");
    revalidatePath("/");
    return { success: true, data: order };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to create order" };
  }
}

export async function createCustomerAction(formData: FormData) {
  const user = await requireAuth();
  if (!hasPermission(user.role, "MANAGE_CUSTOMERS")) {
    return { error: "Permission denied" };
  }

  const raw = Object.fromEntries(formData.entries());
  const parsed = customerSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    const customer = await createCustomer(parsed.data, user.id);
    revalidatePath("/customers");
    return { success: true, data: customer };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to create customer" };
  }
}

export async function updateCustomerAction(id: string, formData: FormData) {
  const user = await requireAuth();
  if (!hasPermission(user.role, "MANAGE_CUSTOMERS")) {
    return { error: "Permission denied" };
  }

  const raw = Object.fromEntries(formData.entries());
  const parsed = customerSchema.partial().safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    const customer = await updateCustomer(id, parsed.data, user.id);
    revalidatePath("/customers");
    return { success: true, data: customer };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to update customer" };
  }
}

export async function sendWhatsAppAction(data: unknown) {
  const user = await requireAuth();
  if (!hasPermission(user.role, "USE_WHATSAPP")) {
    return { error: "Permission denied" };
  }

  const parsed = whatsAppMessageSchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    const result = await sendWhatsAppMessage(parsed.data, user.id);
    revalidatePath("/whatsapp");
    return { success: true, data: result };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to send message" };
  }
}

export async function sendBulkWhatsAppAction(data: unknown) {
  const user = await requireAuth();
  if (!hasPermission(user.role, "USE_WHATSAPP")) {
    return { error: "Permission denied" };
  }

  const parsed = bulkMessageSchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    const customers = await db.customer.findMany({
      where: { id: { in: parsed.data.customerIds } },
    });

    const results = await sendBulkWhatsAppMessages(
      {
        phones: customers.map((c) => ({ phone: c.phone, customerId: c.id })),
        message: parsed.data.message,
        mediaUrl: parsed.data.mediaUrl,
        mediaType: parsed.data.mediaType,
      },
      user.id
    );

    revalidatePath("/whatsapp");
    return { success: true, data: results };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Bulk send failed" };
  }
}

export async function sendReceiptWhatsAppAction(orderId: string) {
  const user = await requireAuth();
  if (!hasPermission(user.role, "USE_WHATSAPP")) {
    return { error: "Permission denied" };
  }

  try {
    const result = await sendOrderReceipt(orderId, user.id);
    return { success: true, data: result };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to send receipt" };
  }
}

export async function initWhatsAppAction() {
  const user = await requireAuth();
  if (!hasPermission(user.role, "USE_WHATSAPP")) {
    return { error: "Permission denied" };
  }

  try {
    const status = await initializeWhatsApp();
    revalidatePath("/whatsapp");
    return { success: true, data: status };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Failed to initialize WhatsApp" };
  }
}

export async function markNotificationReadAction(id: string) {
  const user = await requireAuth();
  const { markNotificationRead } = await import("@/services/notification.service");
  await markNotificationRead(id, user.id);
  revalidatePath("/notifications");
  return { success: true };
}
