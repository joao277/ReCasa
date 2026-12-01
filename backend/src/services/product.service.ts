import { prisma } from "../config/database.js";
import type { CreateProductDTO, ListProductsQueryDTO, UpdateProductDTO } from "../schemas/product.schema.js";
import { AppError } from "../utils/AppError.js";

export async function listProducts({
  page,
  limit,
  search,
}: ListProductsQueryDTO) {
  const where = search
    ? {
        name: {
          contains: search,
          mode: "insensitive" as const,
        },
      }
    : {};

  const [products, totalItems] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: {
        createdAt: "desc",
      },
    }),

    prisma.product.count({ where }),
  ]);

  return {
    products,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages: Math.ceil(totalItems / limit),
    },
  };
}

export async function createProduct(data: CreateProductDTO) {
  return prisma.product.create({
    data: {
      name: data.name,
      description: data.description,
      price: data.price,
      condition: data.condition,
    },
  });
}

export async function getProductById(id: string) {
  const product = await prisma.product.findUnique({
    where: { id },
  });

  if (!product) {
    throw new AppError("Produto não encontrado.", 404);
  }

  return product;
}

export async function updateProductById(
  id: string,
  data: UpdateProductDTO
) {
  const result = await prisma.product.updateMany({
    where: {
      id,
      status: "AVAILABLE",
    },
    data,
  });

  if (result.count === 0) {
    const product = await prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new AppError("Produto não encontrado.", 404);
    }

    throw new AppError(
      "Somente produtos disponíveis podem ser atualizados.",
      409
    );
  }

  return prisma.product.findUniqueOrThrow({
    where: { id },
  });
}

export async function deleteProductById(id: string) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          orderItems: true,
        },
      },
    },
  });

  if (!product) {
    throw new AppError("Produto não encontrado.", 404);
  }

  if (product.status !== "AVAILABLE") {
    throw new AppError(
      "Somente produtos disponíveis podem ser excluídos.",
      409
    );
  }

  if (product._count.orderItems > 0) {
    throw new AppError(
      "Não é possível excluir um produto vinculado a pedidos.",
      409
    );
  }

  await prisma.product.delete({
    where: { id },
  });
}