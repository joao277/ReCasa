
import { Prisma, OrderStatus, PaymentStatus, ProductStatus } from "../generated/prisma/client.js";
import { prisma } from "../config/database.js";
import { simulateGatewayAction, GatewayRequestError } from "./gateway.service.js";

type ExpiredPayment = {
  id: string;
  gatewayId: string | null;
};

async function expirePayment(
  payment: ExpiredPayment,
): Promise<boolean> {
  if (!payment.gatewayId) {
    await prisma.$transaction(async (tx) => {
      const updated = await tx.payment.updateMany({
        where: {
          id: payment.id,
          status: PaymentStatus.PENDING,
        },
        data: {
          status: PaymentStatus.PROCESSING,
        },
      });

      if (updated.count === 1) {
        await tx.paymentEvent.create({
          data: {
            paymentId: payment.id,
            type: "AUTOMATIC_EXPIRATION_MISSING_GATEWAY_ID",
            description:
              "O pagamento não possui identificação no gateway. Foi mantido em processamento para verificação manual.",
          },
        });
      }
    });

    return false;
  }

  const reservation = await prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: {
        id: payment.id,
        status: PaymentStatus.PENDING,
      },
      data: {
        status: PaymentStatus.PROCESSING,
      },
    });

    if (updated.count === 1) {
      await tx.paymentEvent.create({
        data: {
          paymentId: payment.id,
          type: "AUTOMATIC_EXPIRATION_STARTED",
          description:
            "A solicitação de expiração automática foi iniciada no gateway.",
        },
      });
    }

    return updated.count;
  });

  if (reservation !== 1) {
    return false;
  }

  let gatewayResponse;

  try {
    gatewayResponse = await simulateGatewayAction(
      payment.gatewayId,
      "expire",
    );
  } catch (error) {
    const outcome =
      error instanceof GatewayRequestError
        ? error.outcome
        : "UNKNOWN";

    const unknown = outcome === "UNKNOWN";

    await prisma.$transaction(async (tx) => {
      if (!unknown) {
        await tx.payment.updateMany({
          where: {
            id: payment.id,
            status: PaymentStatus.PROCESSING,
          },
          data: {
            status: PaymentStatus.PENDING,
          },
        });
      }

      await tx.paymentEvent.create({
        data: {
          paymentId: payment.id,
          type: unknown
            ? "AUTOMATIC_EXPIRATION_RESULT_UNKNOWN"
            : "AUTOMATIC_EXPIRATION_REJECTED",
          description: unknown
            ? "Não foi possível confirmar a expiração do pagamento no gateway. O pagamento foi mantido em processamento e os produtos continuam reservados."
            : "O gateway não confirmou a expiração automática do pagamento. O pagamento voltou para pendente e os produtos continuam reservados.",
          metadata: {
            outcome,
            httpStatus:
              error instanceof GatewayRequestError
                ? error.httpStatus ?? null
                : null,
          },
        },
      });
    });

    return false;
  }

  if (
    gatewayResponse.id !== payment.gatewayId ||
    gatewayResponse.status !== "expired"
  ) {
    await prisma.paymentEvent.create({
      data: {
        paymentId: payment.id,
        type: "AUTOMATIC_EXPIRATION_UNEXPECTED_RESPONSE",
        description:
          "O gateway retornou uma resposta inesperada durante a expiração. O pagamento foi mantido em processamento e precisa ser verificado.",
        metadata: {
          gatewayId: gatewayResponse.id,
          gatewayStatus: gatewayResponse.status,
        },
      },
    });

    return false;
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.payment.updateMany({
      where: {
        id: payment.id,
        status: PaymentStatus.PROCESSING,
      },
      data: {
        status: PaymentStatus.EXPIRED,
        gatewayStatus: gatewayResponse.status,
      },
    });

    if (updated.count !== 1) {
      await tx.paymentEvent.create({
        data: {
          paymentId: payment.id,
          type: "AUTOMATIC_EXPIRATION_STATE_CONFLICT",
          description:
            "A expiração foi confirmada pelo gateway, mas o estado local do pagamento foi alterado. É necessária verificação.",
          metadata: {
            gatewayStatus: gatewayResponse.status,
          },
        },
      });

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
  let failedOrders = 0;
  let failedPayments = 0;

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
      try {
        const expired = await expirePayment(payment);

        if (expired) {
          expiredPayments++;
        }
      } catch (error) {
        failedPayments++;

        console.error(
          `[Order Expiration] Falha ao expirar pagamento ${payment.id}:`,
          error,
        );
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
      failedOrders++;

      console.error(
        `[Order Expiration] Falha ao expirar pedido ${order.id}:`,
        error,
      );
    }
  }

  return {
    checkedOrders: orders.length,
    expiredOrders,
    expiredPayments,
    failedOrders,
    failedPayments,
  };
}
