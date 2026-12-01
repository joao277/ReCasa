import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../config/database.js";
import { AppError } from "../utils/AppError.js";
import type { CreateOrderDTO, ListOrdersQueryDTO } from "../schemas/order.schema.js";
import { createPaginatedResult, getPaginationParams } from "../utils/pagination.js";

const ORDER_RESERVATION_MINUTES = 15;

const orderDetails = {
  items: {
    include: {
      product: {
        select: {
          id: true,
          name: true,
          condition: true,
          images: true,
        },
      },
    },
  },
  payments: {
    select: {
      id: true,
      amount: true,
      method: true,
      status: true,
      pixCode: true,
      pixExpiresAt: true,
      createdAt: true,
      updatedAt: true,
      events: {
        select: {
          id: true,
          type: true,
          description: true,
          createdAt: true,
        },
        orderBy: {
          createdAt: "asc" as const,
        },
      },
    },
    orderBy: {
      createdAt: "desc" as const,
    },
  },
};

export async function createOrder(
  userId: string,
  data: CreateOrderDTO
) {
  return prisma.$transaction(async (tx) => {
    const products = await tx.product.findMany({
      where: {
        id: {
          in: data.productIds,
        },
      },
    });

    if (products.length !== data.productIds.length) {
      throw new AppError(
        "Um ou mais produtos não foram encontrados.",
        404
      );
    }

    const unavailableProducts = products.filter(
      (product) => product.status !== "AVAILABLE"
    );

    if (unavailableProducts.length > 0) {
      throw new AppError(
        "Um ou mais produtos não estão mais disponíveis.",
        409
      );
    }

    const reservation = await tx.product.updateMany({
      where: {
        id: {
          in: data.productIds,
        },
        status: "AVAILABLE",
      },
      data: {
        status: "RESERVED",
      },
    });

    if (reservation.count !== data.productIds.length) {
      throw new AppError(
        "Um ou mais produtos acabaram de ser reservados por outro cliente.",
        409
      );
    }

    const total = products.reduce(
      (sum, product) => sum.plus(product.price),
      new Prisma.Decimal(0)
    );

    const expiresAt = new Date(
      Date.now() + ORDER_RESERVATION_MINUTES * 60 * 1000
    );

    const order = await tx.order.create({
      data: {
        userId,
        total,
        expiresAt,
        items: {
          create: products.map((product) => ({
            productId: product.id,
            unitPrice: product.price,
          })),
        },
      },
      include: orderDetails,
    });

    return order;
  });
}

export async function listUserOrders(
  userId: string,
  pagination: ListOrdersQueryDTO
) {
  const { page, limit } = pagination;
  const { skip, take } = getPaginationParams(page, limit);

  const [orders, totalItems] = await prisma.$transaction([
    prisma.order.findMany({
      where: { userId },
      include: orderDetails,
      skip,
      take,
      orderBy: {
        createdAt: "desc",
      },
    }),

    prisma.order.count({
      where: { userId },
    }),
  ]);

  return createPaginatedResult(
    orders,
    totalItems,
    page,
    limit
  );
}

export async function getUserOrderById(
  id: string,
  userId: string
) {
  const order = await prisma.order.findFirst({
    where: {
      id,
      userId,
    },
    include: orderDetails,
  });

  if (!order) {
    throw new AppError("Pedido não encontrado.", 404);
  }

  return order;
}

export async function cancelUserOrder(
  id: string,
  userId: string
) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findFirst({
          where: {
            id,
            userId,
          },
          include: {
            items: {
              select: {
                productId: true,
              },
            },
            payments: {
              select: {
                status: true,
              },
            },
          },
        });

        if (!order) {
          throw new AppError("Pedido não encontrado.", 404);
        }

        if (order.status !== "PENDING") {
          throw new AppError(
            "Somente pedidos pendentes podem ser cancelados.",
            409
          );
        }

        const hasActivePayment = order.payments.some(
          (payment) =>
            payment.status === "PENDING" ||
            payment.status === "PROCESSING" ||
            payment.status === "APPROVED"
        );

        if (hasActivePayment) {
          throw new AppError(
            "Não é possível cancelar um pedido com pagamento pendente, em processamento ou aprovado.",
            409
          );
        }

        const cancellation = await tx.order.updateMany({
          where: {
            id,
            userId,
            status: "PENDING",
          },
          data: {
            status: "CANCELLED",
          },
        });

        if (cancellation.count !== 1) {
          throw new AppError(
            "O pedido não pode mais ser cancelado.",
            409
          );
        }

        const productIds = order.items.map(
          (item) => item.productId
        );

        const release = await tx.product.updateMany({
          where: {
            id: {
              in: productIds,
            },
            status: "RESERVED",
          },
          data: {
            status: "AVAILABLE",
          },
        });

        if (release.count !== productIds.length) {
          throw new AppError(
            "Não foi possível liberar todos os produtos do pedido.",
            409
          );
        }

        return tx.order.findUniqueOrThrow({
          where: { id },
          include: orderDetails,
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new AppError(
        "O pedido foi alterado simultaneamente. Tente novamente.",
        409
      );
    }

    throw error;
  }
}