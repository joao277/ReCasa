import { prisma } from "../../src/config/database.js";

interface CreateOrderOptions {
  userId: string;
  productId: string;
}

export async function createOrder({
  userId,
  productId,
}: CreateOrderOptions) {
  const product = await prisma.product.findUniqueOrThrow({
    where: { id: productId },
  });

  await prisma.product.update({
    where: { id: productId },
    data: { status: "RESERVED" },
  });

  return prisma.order.create({
    data: {
      userId,
      total: product.price,
      status: "PENDING",
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      items: {
        create: {
          productId,
          unitPrice: product.price,
        },
      },
    },
    include: {
      items: true,
    },
  });
}