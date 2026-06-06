import { db } from "@/lib/db";
import type { Prisma } from "@prisma/client";

interface LogActivityParams {
  userId: string;
  action: string;
  entity: string;
  entityId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

export async function logActivity(params: LogActivityParams) {
  return db.activityLog.create({
    data: {
      userId: params.userId,
      action: params.action,
      entity: params.entity,
      entityId: params.entityId,
      details: (params.details ?? undefined) as Prisma.InputJsonValue | undefined,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    },
  });
}

export async function getRecentActivities(limit = 20) {
  return db.activityLog.findMany({
    take: limit,
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { id: true, name: true, role: true } },
    },
  });
}

export async function getUserActivities(userId: string, limit = 50) {
  return db.activityLog.findMany({
    where: { userId },
    take: limit,
    orderBy: { createdAt: "desc" },
  });
}
