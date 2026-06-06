import { db } from "@/lib/db";
import { logActivity } from "./activity.service";
import type { CustomerInput } from "@/lib/validations";

export async function createCustomer(input: CustomerInput, userId: string) {
  const existing = await db.customer.findUnique({
    where: { phone: input.phone },
  });

  if (existing && !existing.deletedAt) {
    throw new Error("Customer with this phone number already exists");
  }

  const customer = await db.customer.create({
    data: {
      name: input.name,
      phone: input.phone,
      email: input.email || null,
      notes: input.notes,
      createdById: userId,
    },
  });

  await logActivity({
    userId,
    action: "CREATE_CUSTOMER",
    entity: "Customer",
    entityId: customer.id,
  });

  return customer;
}

export async function updateCustomer(
  id: string,
  input: Partial<CustomerInput>,
  userId: string
) {
  const customer = await db.customer.update({
    where: { id },
    data: {
      ...input,
      email: input.email || undefined,
      updatedById: userId,
    },
  });

  await logActivity({
    userId,
    action: "UPDATE_CUSTOMER",
    entity: "Customer",
    entityId: id,
  });

  return customer;
}

export async function getCustomers(search?: string) {
  return db.customer.findMany({
    where: {
      deletedAt: null,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { phone: { contains: search } },
            ],
          }
        : {}),
    },
    orderBy: { totalSpent: "desc" },
    take: 100,
  });
}

export async function getCustomerById(id: string) {
  return db.customer.findFirst({
    where: { id, deletedAt: null },
    include: {
      orders: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { items: true },
      },
    },
  });
}

export async function getFrequentBuyers(limit = 10) {
  return db.customer.findMany({
    where: { deletedAt: null, orderCount: { gt: 0 } },
    orderBy: [{ orderCount: "desc" }, { totalSpent: "desc" }],
    take: limit,
  });
}
