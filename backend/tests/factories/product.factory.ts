import { randomUUID } from "node:crypto";
import { prisma } from "../../src/config/database.js";
import type { ProductCondition, ProductStatus } from "../../src/generated/prisma/client.js";

interface CreateProductOptions {
  name?: string;
  description?: string;
  price?: number;
  condition?: ProductCondition;
  status?: ProductStatus;
  images?: string[];
}

export async function createProduct(
  options: CreateProductOptions = {}
) {
  const images = options.images ?? [];

  return prisma.product.create({
    data: {
      name:
        options.name ??
        `Vitest Produto ${randomUUID()}`,
      description:
        options.description ??
        "Produto criado para testes automatizados.",
      price: options.price ?? 499.9,
      condition: options.condition ?? "GOOD",
      status: options.status ?? "AVAILABLE",
      images: {
        create: images.map((url, index) => ({
          url,
          position: index,
          isMain: index === 0,
        })),
      },
    },
    include: {
      images: {
        orderBy: {
          position: "asc",
        },
      },
    },
  });
}