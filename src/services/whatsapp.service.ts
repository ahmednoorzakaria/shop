import path from "path";
import { db } from "@/lib/db";
import { logActivity } from "./activity.service";
import { createNotification } from "./notification.service";
import { NotificationType } from "@prisma/client";

type WhatsAppClient = {
  initialize: () => Promise<void>;
  on: (event: string, callback: (...args: unknown[]) => void) => void;
  sendMessage: (chatId: string, content: unknown) => Promise<unknown>;
  destroy: () => Promise<void>;
  info?: { wid?: { user?: string } };
};

let client: WhatsAppClient | null = null;
let isInitializing = false;
let qrCodeData: string | null = null;
let isReady = false;

function formatPhone(phone: string): string {
  const cleaned = phone.replace(/\D/g, "");
  if (cleaned.startsWith("0")) return `254${cleaned.slice(1)}@c.us`;
  if (!cleaned.startsWith("254")) return `254${cleaned}@c.us`;
  return `${cleaned}@c.us`;
}

async function getWhatsAppClient(): Promise<WhatsAppClient | null> {
  if (typeof window !== "undefined") return null;
  if (client && isReady) return client;

  if (isInitializing) return null;
  isInitializing = true;

  try {
    const { Client, LocalAuth, MessageMedia } = await import("whatsapp-web.js");
    const qrcode = await import("qrcode");

    const sessionPath =
      process.env.WHATSAPP_SESSION_PATH ||
      path.join(process.cwd(), ".wwebjs_auth");

    client = new Client({
      authStrategy: new LocalAuth({ dataPath: sessionPath }),
      puppeteer: {
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-accelerated-2d-canvas",
          "--no-first-run",
          "--no-zygote",
          "--disable-gpu",
        ],
      },
    }) as WhatsAppClient;

    client.on("qr", async (qr: unknown) => {
      qrCodeData = await qrcode.toDataURL(qr as string);
      await db.whatsAppSession.upsert({
        where: { sessionId: "default" },
        create: { sessionId: "default", isReady: false, qrCode: qrCodeData },
        update: { isReady: false, qrCode: qrCodeData, lastSeen: new Date() },
      });
    });

    client.on("ready", async () => {
      isReady = true;
      qrCodeData = null;
      await db.whatsAppSession.upsert({
        where: { sessionId: "default" },
        create: { sessionId: "default", isReady: true },
        update: { isReady: true, qrCode: null, lastSeen: new Date() },
      });
    });

    client.on("disconnected", async () => {
      isReady = false;
      client = null;
      await db.whatsAppSession.update({
        where: { sessionId: "default" },
        data: { isReady: false, lastSeen: new Date() },
      }).catch(() => {});
    });

    await client.initialize();
    return client;
  } catch (error) {
    console.error("WhatsApp init error:", error);
    isInitializing = false;
    return null;
  } finally {
    isInitializing = false;
  }
}

export async function getWhatsAppStatus() {
  const session = await db.whatsAppSession.findUnique({
    where: { sessionId: "default" },
  });

  return {
    isReady: isReady || session?.isReady || false,
    qrCode: qrCodeData || session?.qrCode || null,
    lastSeen: session?.lastSeen,
  };
}

export async function initializeWhatsApp() {
  await getWhatsAppClient();
  return getWhatsAppStatus();
}

export async function sendWhatsAppMessage(
  params: {
    phone: string;
    message: string;
    mediaUrl?: string;
    mediaType?: string;
    customerId?: string;
    orderId?: string;
  },
  userId: string
) {
  const chatId = formatPhone(params.phone);

  const messageRecord = await db.whatsAppMessage.create({
    data: {
      phone: params.phone,
      message: params.message,
      mediaUrl: params.mediaUrl,
      mediaType: params.mediaType,
      customerId: params.customerId,
      status: "PENDING",
      userId,
      createdById: userId,
    },
  });

  try {
    const waClient = await getWhatsAppClient();
    if (!waClient || !isReady) {
      throw new Error("WhatsApp not connected. Please scan QR code first.");
    }

    const { MessageMedia } = await import("whatsapp-web.js");

    if (params.mediaUrl) {
      const media = await MessageMedia.fromUrl(params.mediaUrl);
      if (params.message) {
        await waClient.sendMessage(chatId, media);
        await waClient.sendMessage(chatId, params.message);
      } else {
        await waClient.sendMessage(chatId, media);
      }
    } else {
      await waClient.sendMessage(chatId, params.message);
    }

    await db.whatsAppMessage.update({
      where: { id: messageRecord.id },
      data: { status: "SENT", updatedById: userId },
    });

    await logActivity({
      userId,
      action: "WHATSAPP_SEND",
      entity: "WhatsAppMessage",
      entityId: messageRecord.id,
      details: { phone: params.phone },
    });

    return { success: true, messageId: messageRecord.id };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Failed to send message";

    await db.whatsAppMessage.update({
      where: { id: messageRecord.id },
      data: { status: "FAILED", error: errorMsg, updatedById: userId },
    });

    await createNotification(
      userId,
      NotificationType.WHATSAPP_FAILURE,
      "WhatsApp Message Failed",
      `Failed to send to ${params.phone}: ${errorMsg}`,
      "/whatsapp"
    );

    throw error;
  }
}

export async function sendBulkWhatsAppMessages(
  params: {
    phones: { phone: string; customerId?: string }[];
    message: string;
    mediaUrl?: string;
    mediaType?: string;
  },
  userId: string
) {
  const results = [];

  for (const recipient of params.phones) {
    try {
      const result = await sendWhatsAppMessage(
        {
          phone: recipient.phone,
          message: params.message,
          mediaUrl: params.mediaUrl,
          mediaType: params.mediaType,
          customerId: recipient.customerId,
        },
        userId
      );
      results.push({ phone: recipient.phone, ...result });
    } catch (error) {
      results.push({
        phone: recipient.phone,
        success: false,
        error: error instanceof Error ? error.message : "Failed",
      });
    }
  }

  return results;
}

export async function getWhatsAppMessages(limit = 50) {
  return db.whatsAppMessage.findMany({
    take: limit,
    orderBy: { createdAt: "desc" },
    include: {
      customer: { select: { id: true, name: true } },
      user: { select: { id: true, name: true } },
    },
  });
}

export async function sendOrderReceipt(orderId: string, userId: string) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { items: true, salesperson: true },
  });

  if (!order) throw new Error("Order not found");

  const shopName = process.env.NEXT_PUBLIC_SHOP_NAME || "Fashion Shop";
  const itemsList = order.items
    .map(
      (i) =>
        `${i.productName} (${i.color}/${i.size}) x${i.quantity} - KES ${Number(i.total).toLocaleString()}`
    )
    .join("\n");

  const message = `🧾 *${shopName} Receipt*\n\n` +
    `Receipt: ${order.receiptNumber}\n` +
    `Date: ${order.createdAt.toLocaleString()}\n` +
    `Customer: ${order.customerName}\n\n` +
    `*Items:*\n${itemsList}\n\n` +
    `Subtotal: KES ${Number(order.subtotal).toLocaleString()}\n` +
    `Discount: KES ${Number(order.discount).toLocaleString()}\n` +
    `*Total: KES ${Number(order.total).toLocaleString()}*\n\n` +
    `Payment: ${order.paymentMethod}\n` +
    `Salesperson: ${order.salesperson.name}\n\n` +
    `Thank you for shopping with us! 🛍️`;

  return sendWhatsAppMessage(
    {
      phone: order.customerPhone,
      message,
      customerId: order.customerId ?? undefined,
      orderId: order.id,
    },
    userId
  );
}
