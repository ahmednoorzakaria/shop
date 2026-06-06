import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { generateSKU, generateReceiptNumber } from "../src/lib/utils";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  const adminPassword = await bcrypt.hash("admin123", 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@fashion.com" },
    update: {},
    create: {
      email: "admin@fashion.com",
      name: "Admin User",
      password: adminPassword,
      role: UserRole.ADMIN,
      phone: "+254700000001",
    },
  });

  const manager = await prisma.user.upsert({
    where: { email: "manager@fashion.com" },
    update: {},
    create: {
      email: "manager@fashion.com",
      name: "Shop Manager",
      password: adminPassword,
      role: UserRole.MANAGER,
      phone: "+254700000002",
      createdById: admin.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "sales@fashion.com" },
    update: {},
    create: {
      email: "sales@fashion.com",
      name: "Sales Person",
      password: adminPassword,
      role: UserRole.SALESPERSON,
      phone: "+254700000003",
      createdById: admin.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "store@fashion.com" },
    update: {},
    create: {
      email: "store@fashion.com",
      name: "Store Keeper",
      password: adminPassword,
      role: UserRole.STOREKEEPER,
      phone: "+254700000004",
      createdById: admin.id,
    },
  });

  const category = await prisma.category.upsert({
    where: { name: "Dresses" },
    update: {},
    create: { name: "Dresses", description: "Women dresses", createdById: admin.id },
  });

  await prisma.category.upsert({
    where: { name: "Tops" },
    update: {},
    create: { name: "Tops", description: "Shirts and blouses", createdById: admin.id },
  });

  const supplier = await prisma.supplier.upsert({
    where: { id: "00000000-0000-0000-0000-000000000001" },
    update: {},
    create: {
      id: "00000000-0000-0000-0000-000000000001",
      name: "Nairobi Fashion Suppliers",
      phone: "+254712345678",
      email: "orders@nfashion.co.ke",
      address: "Industrial Area, Nairobi",
      createdById: admin.id,
    },
  });

  const products = [
    { name: "Floral Summer Dress", designCode: "DRS-001", colors: ["Red", "Blue"], sizes: ["S", "M", "L"], buy: 800, sell: 1500 },
    { name: "Classic White Blouse", designCode: "TOP-001", colors: ["White", "Cream"], sizes: ["S", "M", "L", "XL"], buy: 500, sell: 1200 },
    { name: "Denim Jacket", designCode: "JKT-001", colors: ["Blue", "Black"], sizes: ["M", "L", "XL"], buy: 1200, sell: 2500 },
  ];

  for (const p of products) {
    const product = await prisma.product.upsert({
      where: { designCode: p.designCode },
      update: {},
      create: {
        name: p.name,
        designCode: p.designCode,
        categoryId: category.id,
        supplierId: supplier.id,
        createdById: admin.id,
      },
    });

    for (const color of p.colors) {
      for (const size of p.sizes) {
        const sku = generateSKU(p.designCode, color, size);
        await prisma.productVariant.upsert({
          where: { sku },
          update: {},
          create: {
            productId: product.id,
            sku,
            color,
            size,
            buyingPrice: p.buy,
            sellingPrice: p.sell,
            storeQuantity: 20,
            shopQuantity: 5,
            lowStockThreshold: 5,
            createdById: admin.id,
          },
        });
      }
    }
  }

  const customers = [
    { name: "Jane Wanjiku", phone: "0712345678" },
    { name: "Mary Akinyi", phone: "0723456789" },
    { name: "Grace Muthoni", phone: "0734567890" },
  ];

  for (const c of customers) {
    await prisma.customer.upsert({
      where: { phone: c.phone },
      update: {},
      create: { ...c, createdById: admin.id },
    });
  }

  const salesperson = await prisma.user.findUnique({ where: { email: "sales@fashion.com" } });
  const variant = await prisma.productVariant.findFirst({
    include: { product: true },
  });

  if (salesperson && variant) {
    const existingOrder = await prisma.order.findFirst({
      where: { receiptNumber: "RCP-SEED-0001" },
    });

    if (!existingOrder) {
      await prisma.order.create({
        data: {
          receiptNumber: "RCP-SEED-0001",
          customerName: "Jane Wanjiku",
          customerPhone: "0712345678",
          subtotal: 1500,
          discount: 0,
          total: 1500,
        paymentMethod: "MPESA",
        paymentStatus: "PAID",
        fulfillmentStatus: "TAKEN",
        amountPaid: 1500,
        salespersonId: salesperson.id,
          createdById: salesperson.id,
          items: {
            create: {
              variantId: variant.id,
              productName: variant.product.name,
              designCode: variant.product.designCode,
              color: variant.color,
              size: variant.size,
              quantity: 1,
              unitPrice: variant.sellingPrice,
              total: variant.sellingPrice,
              createdById: salesperson.id,
            },
          },
          payments: {
            create: {
              amount: variant.sellingPrice,
              method: "MPESA",
              status: "PAID",
              reference: "QAB1234567",
              createdById: salesperson.id,
            },
          },
        },
      });
    }
  }

  await prisma.appSetting.upsert({
    where: { key: "shop_name" },
    update: { value: "Fashion Shop Nairobi" },
    create: { key: "shop_name", value: "Fashion Shop Nairobi" },
  });

  console.log("Seed completed!");
  console.log("Login: admin@fashion.com / admin123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
