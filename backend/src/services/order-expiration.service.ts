
import { Prisma, OrderStatus, PaymentStatus, ProductStatus } from "../generated/prisma/client.js";
import { prisma } from "../config/database.js";
import { simulateGatewayAction, GatewayRequestError } from "./gateway.service.js";

type ExpiredPayment = {
  id: string;
  gatewayId: string | null;
};

async function markPaymentProcessing(
  paymentId: string,
  type: string,
  description: string,
  metadata?: Prisma.InputJsonValue,
) {
  await prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: {
        id: paymentId,
        status: PaymentStatus.PENDING,
      },
      data: {
        status: PaymentStatus.PROCESSING,
      },
    });

    if (updated.count === 1) {
      await tx.paymentEvent.create({
        data: {
          paymentId,
          type,
          description,
          ...(metadata !== undefined && { metadata }),
        },
      });
    }
  });
}

async function expirePayment(
  payment: ExpiredPayment,
): Promise<boolean> {
  if (!payment.gatewayId) {
    return false;
  }

  let gatewayResponse;

  try {
    gatewayResponse = await simulateGatewayAction(
      payment.gatewayId,
      "expire",
    );
  } catch (error) {
    if (
      error instanceof GatewayRequestError &&
      error.outcome !== "UNKNOWN"
    ) {
      await prisma.paymentEvent.create({
        data: {
          paymentId: payment.id,
          type: "AUTOMATIC_EXPIRATION_REJECTED",
          description:
            "O gateway não confirmou a expiração automática do pagamento. O pedido continuará reservado.",
          metadata: {
            outcome: error.outcome,
            httpStatus: error.httpStatus ?? null,
          },
        },
      });

      return false;
    }

    await markPaymentProcessing(
      payment.id,
      "AUTOMATIC_EXPIRATION_RESULT_UNKNOWN",
      "Não foi possível confirmar a expiração do pagamento no gateway. O pagamento foi mantido em processamento e os produtos continuam reservados.",
    );

    return false;
  }

  if (
    gatewayResponse.id !== payment.gatewayId ||
    gatewayResponse.status !== "expired"
  ) {
    await markPaymentProcessing(
      payment.id,
      "AUTOMATIC_EXPIRATION_UNEXPECTED_RESPONSE",
      "O gateway retornou uma resposta inesperada durante a expiração. É necessária verificação.",
      {
        gatewayId: gatewayResponse.id,
        gatewayStatus: gatewayResponse.status,
      },
    );

    return false;
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: {
        id: payment.id,
        status: PaymentStatus.PENDING,
      },
      data: {
        status: PaymentStatus.EXPIRED,
        gatewayStatus: gatewayResponse.status,
      },
    });

    if (updated.count !== 1) {
      return false;
    }

    await tx.paymentEvent.create({
      data: {
        paymentId: payment.id,
        type: "AUTOMATIC_EXPIRATION_CONFIRMED",
        description:
          "A expiração do pagamento foi confirmada pelo gateway.",
        metadata: {
          gatewayStatus: gatewayResponse.status,
          simulated: gatewayResponse.simulated ?? null,
          environment: gatewayResponse.environment ?? null,
        },
      },
    });

    return true;
  });
}

async function expireOrderAndReleaseProducts(
  orderId: string,
  now: Date,
): Promise<boolean> {
  return prisma.$transaction(
    async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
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

      if (
        !order ||
        order.status !== OrderStatus.PENDING ||
        order.expiresAt > now
      ) {
        return false;
      }

      const hasUnresolvedPayment = order.payments.some(
        (payment) =>
          payment.status === PaymentStatus.PENDING ||
          payment.status === PaymentStatus.PROCESSING ||
          payment.status === PaymentStatus.APPROVED,
      );

      if (hasUnresolvedPayment) {
        return false;
      }

      const expiration = await tx.order.updateMany({
        where: {
          id: orderId,
          status: OrderStatus.PENDING,
          expiresAt: {
            lte: now,
          },
        },
        data: {
          status: OrderStatus.EXPIRED,
        },
      });

      if (expiration.count !== 1) {
        return false;
      }

      const productIds = order.items.map(
        (item) => item.productId,
      );

      const release = await tx.product.updateMany({
        where: {
          id: {
            in: productIds,
          },
          status: ProductStatus.RESERVED,
        },
        data: {
          status: ProductStatus.AVAILABLE,
        },
      });

      if (release.count !== productIds.length) {
        throw new Error(
          `Não foi possível liberar todos os produtos do pedido ${orderId}.`,
        );
      }

      return true;
    },
    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.Serializable,
    },
  );
}

export async function expirePendingOrders() {
  const now = new Date();

  const orders = await prisma.order.findMany({
    where: {
      status: OrderStatus.PENDING,
      expiresAt: {
        lte: now,
      },
    },
    select: {
      id: true,
      payments: {
        where: {
          status: {
            in: [
              PaymentStatus.PENDING,
              PaymentStatus.PROCESSING,
              PaymentStatus.APPROVED,
            ],
          },
        },
        select: {
          id: true,
          status: true,
          gatewayId: true,
        },
      },
    },
    orderBy: {
      expiresAt: "asc",
    },
    take: 50,
  });

  let expiredOrders = 0;
  let expiredPayments = 0;

  for (const order of orders) {
    const hasUnresolvedPayment = order.payments.some(
      (payment) =>
        payment.status === PaymentStatus.PROCESSING ||
        payment.status === PaymentStatus.APPROVED,
    );

    if (hasUnresolvedPayment) {
      continue;
    }

    const pendingPayments = order.payments.filter(
      (payment) => payment.status === PaymentStatus.PENDING,
    );

    for (const payment of pendingPayments) {
      const expired = await expirePayment(payment);

      if (expired) {
        expiredPayments++;
      }
    }

    try {
      const expired = await expireOrderAndReleaseProducts(
        order.id,
        now,
      );

      if (expired) {
        expiredOrders++;
      }
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034"
      ) {
        continue;
      }

      throw error;
    }
  }

  return {
    checkedOrders: orders.length,
    expiredOrders,
    expiredPayments,
  };
}
