import { prisma } from "../config/database.js";
import type { CreateProductDTO, ListProductsQueryDTO, UpdateProductDTO } from "../schemas/product.schema.js";
import { AppError } from "../utils/AppError.js";
import { createPaginatedResult, getPaginationParams } from "../utils/pagination.js";

const productImagesInclude = {
  images: {
    orderBy: {
      position: "asc" as const,
    },
  },
};

export async function listProducts({
  page,
  limit,
  search,
}: ListProductsQueryDTO) {
  const where = {
    status: "AVAILABLE" as const,
    ...(search
      ? {
          name: {
            contains: search,
            mode: "insensitive" as const,
          },
        }
      : {}),
  };

  const { skip, take } = getPaginationParams(page, limit);

  const [products, totalItems] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      include: productImagesInclude,
      skip,
      take,
      orderBy: {
        createdAt: "desc",
      },
    }),

    prisma.product.count({ where }),
  ]);

  return createPaginatedResult(
    products,
    totalItems,
    page,
    limit
  );
}

export async function createProduct(data: CreateProductDTO) {
  const { images, ...productData } = data;

  return prisma.product.create({
    data: {
      ...productData,
      images: {
        create: images.map((url, index) => ({
          url,
          position: index,
          isMain: index === 0,
        })),
      },
    },
    include: productImagesInclude,
  });
}

export async function getProductById(id: string) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: productImagesInclude,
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
  const { images, ...productData } = data;

  return prisma.$transaction(async (tx) => {
    const result = await tx.product.updateMany({
      where: {
        id,
        status: "AVAILABLE",
      },
      data: {
        ...productData,
        updatedAt: new Date(),
      },
    });

    if (result.count === 0) {
      const product = await tx.product.findUnique({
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

    if (images !== undefined) {
      await tx.productImage.deleteMany({
        where: { productId: id },
      });

      if (images.length > 0) {
        await tx.productImage.createMany({
          data: images.map((url, index) => ({
            productId: id,
            url,
            position: index,
            isMain: index === 0,
          })),
        });
      }
    }

    return tx.product.findUniqueOrThrow({
      where: { id },
      include: productImagesInclude,
    });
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