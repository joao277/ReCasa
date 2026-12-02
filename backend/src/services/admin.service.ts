import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../config/database.js";
import { AppError } from "../utils/AppError.js";
import type { AdminOrdersQueryDTO, AdminPaymentsQueryDTO, AdminProductsQueryDTO } from "../schemas/admin.schema.js";
import { createPaginatedResult, getPaginationParams } from "../utils/pagination.js";

function getOrderOrderBy(
  sortBy: AdminOrdersQueryDTO["sortBy"],
  sortOrder: AdminOrdersQueryDTO["sortOrder"],
): Prisma.OrderOrderByWithRelationInput[] {
  switch (sortBy) {
    case "updatedAt":
      return [
        { updatedAt: sortOrder },
        { id: sortOrder },
      ];

    case "total":
      return [
        { total: sortOrder },
        { id: sortOrder },
      ];

    case "status":
      return [
        { status: sortOrder },
        { id: sortOrder },
      ];

    default:
      return [
        { createdAt: sortOrder },
        { id: sortOrder },
      ];
  }
}

function getPaymentOrderBy(
  sortBy: AdminPaymentsQueryDTO["sortBy"],
  sortOrder: AdminPaymentsQueryDTO["sortOrder"],
): Prisma.PaymentOrderByWithRelationInput[] {
  switch (sortBy) {
    case "updatedAt":
      return [
        { updatedAt: sortOrder },
        { id: sortOrder },
      ];

    case "amount":
      return [
        { amount: sortOrder },
        { id: sortOrder },
      ];

    case "status":
      return [
        { status: sortOrder },
        { id: sortOrder },
      ];

    default:
      return [
        { createdAt: sortOrder },
        { id: sortOrder },
      ];
  }
}

export async function listAdminOrders(
  query: AdminOrdersQueryDTO,
) {
  const { page, limit } = query;
  const { skip, take } = getPaginationParams(page, limit);

  const where: Prisma.OrderWhereInput = {
    ...(query.status && {
      status: query.status,
    }),
  };

  const [orders, totalItems] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            items: true,
            payments: true,
          },
        },
      },
      skip,
      take,
      orderBy: getOrderOrderBy(
        query.sortBy,
        query.sortOrder,
      ),
    }),

    prisma.order.count({
      where,
    }),
  ]);

  return createPaginatedResult(
    orders,
    totalItems,
    page,
    limit,
  );
}

export async function getAdminOrderById(
  id: string,
) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
        },
      },
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              condition: true,
              status: true,
              images: {
                orderBy: {
                  position: "asc",
                },
              },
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
          gatewayId: true,
          gatewayStatus: true,
          pixExpiresAt: true,
          createdAt: true,
          updatedAt: true,
          events: {
            select: {
              id: true,
              type: true,
              description: true,
              metadata: true,
              createdAt: true,
            },
            orderBy: {
              createdAt: "asc",
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      },
    },
  });

  if (!order) {
    throw new AppError("Pedido não encontrado.", 404);
  }

  return order;
}

export async function listAdminPayments(
  query: AdminPaymentsQueryDTO,
) {
  const { page, limit } = query;
  const { skip, take } = getPaginationParams(page, limit);

  const where: Prisma.PaymentWhereInput = {
    ...(query.status && {
      status: query.status,
    }),
    ...(query.method && {
      method: query.method,
    }),
  };

  const [payments, totalItems] = await prisma.$transaction([
    prisma.payment.findMany({
      where,
      include: {
        order: {
          select: {
            id: true,
            status: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
      skip,
      take,
      orderBy: getPaymentOrderBy(
        query.sortBy,
        query.sortOrder,
      ),
    }),

    prisma.payment.count({
      where,
    }),
  ]);

  return createPaginatedResult(
    payments,
    totalItems,
    page,
    limit,
  );
}

export async function getAdminPaymentById(
  id: string,
) {
  const payment = await prisma.payment.findUnique({
    where: { id },
    include: {
      events: {
        select: {
          id: true,
          type: true,
          description: true,
          metadata: true,
          createdAt: true,
        },
        orderBy: {
          createdAt: "asc",
        },
      },
      order: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              createdAt: true,
            },
          },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  condition: true,
                  status: true,
                  images: {
                    orderBy: {
                      position: "asc",
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!payment) {
    throw new AppError("Pagamento não encontrado.", 404);
  }

  return payment;
}

export async function listAdminProducts(
  query: AdminProductsQueryDTO,
) {
  const { page, limit } = query;
  const { skip, take } = getPaginationParams(page, limit);

  const where: Prisma.ProductWhereInput = {
    ...(query.status && {
      status: query.status,
    }),
    ...(query.search && {
      name: {
        contains: query.search,
        mode: "insensitive",
      },
    }),
  };

  const [products, totalItems] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      include: {
        images: {
          orderBy: {
            position: "asc",
          },
        },
      },
      skip,
      take,
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" },
      ],
    }),

    prisma.product.count({
      where,
    }),
  ]);

  return createPaginatedResult(
    products,
    totalItems,
    page,
    limit,
  );
}