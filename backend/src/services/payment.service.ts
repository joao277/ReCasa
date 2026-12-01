import { Prisma, PaymentStatus, OrderStatus, ProductStatus } from "../generated/prisma/client.js";
import { prisma } from "../config/database.js";
import { AppError } from "../utils/AppError.js";
import { createGatewayPix, simulateGatewayAction, GatewayRequestError, type GatewayAction } from "./gateway.service.js";

const paymentDetails = {
  id: true,
  orderId: true,
  amount: true,
  method: true,
  status: true,
  idempotencyKey: true,
  gatewayId: true,
  gatewayStatus: true,
  pixCode: true,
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
      createdAt: "asc" as const,
    },
  },
};

type PaymentTransaction = Prisma.TransactionClient;

type FinalPaymentStatus =
  | "APPROVED"
  | "DECLINED"
  | "CANCELLED"
  | "EXPIRED";

const allowedTransitions: Record<GatewayAction, FinalPaymentStatus> = {
  approve: "APPROVED",
  decline: "DECLINED",
  cancel: "CANCELLED",
  expire: "EXPIRED",
};

async function createPaymentEvent(
  tx: PaymentTransaction,
  paymentId: string,
  type: string,
  description: string,
  metadata?: Prisma.InputJsonValue,
) {
  return tx.paymentEvent.create({
    data: {
      paymentId,
      type,
      description,
      ...(metadata !== undefined && { metadata }),
    },
  });
}

function getGatewayErrorStatus(error: GatewayRequestError): number {
  switch (error.outcome) {
    case "NOT_SENT":
      return 503;
    case "REJECTED":
      return 502;
    case "UNKNOWN":
      return 502;
  }
}

async function findExistingPayment(
  idempotencyKey: string,
  orderId: string,
  userId: string,
) {
  const existingPayment = await prisma.payment.findUnique({
    where: { idempotencyKey },
    include: {
      order: {
        select: {
          userId: true,
        },
      },
    },
  });

  if (!existingPayment) {
    return null;
  }

  if (existingPayment.orderId !== orderId) {
    throw new AppError(
      "Esta chave de idempotência já foi utilizada em outro pedido.",
      409,
    );
  }

  if (existingPayment.order.userId !== userId) {
    throw new AppError("Pedido não encontrado.", 404);
  }

  return prisma.payment.findUnique({
    where: { id: existingPayment.id },
    select: paymentDetails,
  });
}

function isPrismaError(
  error: unknown,
  code: string,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === code
  );
}

export async function createPixPayment(
  userId: string,
  orderId: string,
  idempotencyKey: string,
) {
  if (!idempotencyKey?.trim()) {
    throw new AppError("A chave de idempotência é obrigatória.", 400);
  }

  const existingPayment = await findExistingPayment(
    idempotencyKey,
    orderId,
    userId,
  );

  if (existingPayment) {
    return existingPayment;
  }

  let payment;
  let orderExpiresAt: Date;

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findFirst({
          where: {
            id: orderId,
            userId,
          },
        });

        if (!order) {
          throw new AppError("Pedido não encontrado.", 404);
        }

        if (order.status !== OrderStatus.PENDING) {
          throw new AppError(
            "Não é possível iniciar o pagamento deste pedido.",
            409,
          );
        }

        if (order.expiresAt <= new Date()) {
          throw new AppError(
            "O prazo para pagamento deste pedido expirou.",
            409,
          );
        }

        const activePayment = await tx.payment.findFirst({
          where: {
            orderId,
            status: {
              in: [
                PaymentStatus.PENDING,
                PaymentStatus.PROCESSING,
              ],
            },
          },
        });

        if (activePayment) {
          throw new AppError(
            "Este pedido já possui um pagamento em andamento.",
            409,
          );
        }

        const createdPayment = await tx.payment.create({
          data: {
            orderId,
            amount: order.total,
            method: "PIX",
            status: PaymentStatus.PROCESSING,
            idempotencyKey,
          },
        });

        await createPaymentEvent(
          tx,
          createdPayment.id,
          "PAYMENT_CREATION_STARTED",
          "Solicitação de criação do pagamento enviada ao gateway.",
        );

        return {
          payment: createdPayment,
          orderExpiresAt: order.expiresAt,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    payment = result.payment;
    orderExpiresAt = result.orderExpiresAt;
  } catch (error) {
    if (isPrismaError(error, "P2002") || isPrismaError(error, "P2034")) {
      const concurrentPayment = await findExistingPayment(
        idempotencyKey,
        orderId,
        userId,
      );

      if (concurrentPayment) {
        return concurrentPayment;
      }

      if (isPrismaError(error, "P2034")) {
        throw new AppError(
          "O pedido foi alterado simultaneamente. Tente novamente.",
          409,
        );
      }
    }

    throw error;
  }

  let gatewayPayment;

  try {
    gatewayPayment = await createGatewayPix(
      Number(payment.amount),
      payment.id,
    );
  } catch (error) {
    if (error instanceof GatewayRequestError) {
      const failed = error.outcome !== "UNKNOWN";

      const updatedPayment = await prisma.$transaction(async (tx) => {
        const updated = await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: failed
              ? PaymentStatus.FAILED
              : PaymentStatus.PROCESSING,
          },
          select: paymentDetails,
        });

        await createPaymentEvent(
          tx,
          payment.id,
          failed
            ? "GATEWAY_REQUEST_FAILED"
            : "GATEWAY_RESULT_UNKNOWN",
          error.message,
          {
            outcome: error.outcome,
            httpStatus: error.httpStatus ?? null,
          },
        );

        return updated;
      });

      if (error.outcome === "NOT_SENT") {
        throw new AppError(
          "O serviço de pagamento não está configurado corretamente.",
          503,
        );
      }

      if (error.outcome === "REJECTED") {
        return updatedPayment;
      }

      throw new AppError(
        "Não foi possível confirmar o resultado da solicitação de pagamento.",
        502,
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.PROCESSING },
      });

      await createPaymentEvent(
        tx,
        payment.id,
        "GATEWAY_RESULT_UNKNOWN",
        "Ocorreu um erro inesperado durante a comunicação com o gateway. O resultado precisa ser verificado.",
      );
    });

    throw new AppError(
      "Não foi possível confirmar o resultado da solicitação de pagamento.",
      502,
    );
  }

  const gatewayStatus = gatewayPayment.status;

  if (
    gatewayPayment.amount !== undefined &&
    !new Prisma.Decimal(gatewayPayment.amount).equals(payment.amount)
  ) {
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          gatewayId: gatewayPayment.id,
          gatewayStatus,
          pixCode: gatewayPayment.pix_code,
          pixExpiresAt: orderExpiresAt,
          status: PaymentStatus.PROCESSING,
        },
      });

      await createPaymentEvent(
        tx,
        payment.id,
        "GATEWAY_AMOUNT_MISMATCH",
        "O valor informado pelo gateway é diferente do valor solicitado. O pagamento foi mantido em processamento para verificação.",
        {
          expectedAmount: Number(payment.amount),
          receivedAmount: gatewayPayment.amount,
          gatewayId: gatewayPayment.id,
        },
      );
    });

    throw new AppError(
      "O gateway retornou um valor diferente do solicitado. O pagamento precisa ser verificado.",
      502,
    );
  }

  let localStatus: PaymentStatus;

  switch (gatewayStatus) {
    case "pending":
      localStatus = PaymentStatus.PENDING;
      break;

    case "declined":
      localStatus = PaymentStatus.DECLINED;
      break;

    case "failed":
      localStatus = PaymentStatus.FAILED;
      break;

    case "approved":
      localStatus = PaymentStatus.PROCESSING;
      break;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          gatewayId: gatewayPayment.id,
          gatewayStatus,
          pixCode: gatewayPayment.pix_code,
          pixExpiresAt: orderExpiresAt,
          status: localStatus,
        },
        select: paymentDetails,
      });

      await createPaymentEvent(
        tx,
        payment.id,
        "GATEWAY_RESPONSE_RECEIVED",
        "Resposta de criação do pagamento recebida do gateway.",
        {
          gatewayId: gatewayPayment.id,
          gatewayStatus,
          simulated: gatewayPayment.simulated ?? null,
          environment: gatewayPayment.environment ?? null,
        },
      );

      if (gatewayStatus === "approved") {
        await createPaymentEvent(
          tx,
          payment.id,
          "UNEXPECTED_GATEWAY_APPROVAL",
          "O gateway retornou um pagamento aprovado durante a criação. O estado foi mantido como PROCESSING para verificação.",
        );
      }

      return updatedPayment;
    });
  } catch {
    await prisma.paymentEvent.create({
      data: {
        paymentId: payment.id,
        type: "GATEWAY_RESPONSE_PERSISTENCE_FAILED",
        description:
          "O gateway respondeu à criação do pagamento, mas houve uma falha ao persistir a resposta no banco de dados. É necessária reconciliação.",
        metadata: {
          gatewayId: gatewayPayment.id,
          gatewayStatus,
        },
      },
    });

    throw new AppError(
      "O pagamento foi recebido pelo gateway, mas não foi possível salvar sua resposta. É necessária verificação.",
      500,
    );
  }
}

export async function getPaymentById(
  paymentId: string,
  userId: string,
  userRole: string,
) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      order: {
        select: {
          userId: true,
        },
      },
    },
  });

  if (!payment) {
    throw new AppError("Pagamento não encontrado.", 404);
  }

  if (userRole !== "ADMIN" && payment.order.userId !== userId) {
    throw new AppError("Pagamento não encontrado.", 404);
  }

  return prisma.payment.findUnique({
    where: { id: paymentId },
    select: paymentDetails,
  });
}

export async function simulatePayment(
  paymentId: string,
  action: GatewayAction,
) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      order: true,
    },
  });

  if (!payment) {
    throw new AppError("Pagamento não encontrado.", 404);
  }

  if (payment.status !== PaymentStatus.PENDING) {
    throw new AppError(
      "Somente pagamentos pendentes podem receber esta ação.",
      409,
    );
  }

  if (!payment.gatewayId) {
    throw new AppError(
      "Este pagamento não possui identificação no gateway.",
      409,
    );
  }

  if (payment.order.status !== OrderStatus.PENDING) {
    throw new AppError(
      "O pedido não está mais aguardando pagamento.",
      409,
    );
  }

  if (
    action === "approve" &&
    payment.order.expiresAt <= new Date()
  ) {
    throw new AppError(
      "Não é possível aprovar um pagamento após a expiração do pedido.",
      409,
    );
  }

  const reservation = await prisma.payment.updateMany({
    where: {
      id: payment.id,
      status: PaymentStatus.PENDING,
    },
    data: {
      status: PaymentStatus.PROCESSING,
    },
  });

  if (reservation.count !== 1) {
    throw new AppError(
      "Este pagamento já está sendo processado ou não está mais disponível.",
      409,
    );
  }

  let gatewayResponse: Awaited<ReturnType<typeof simulateGatewayAction>>;

  try {
    gatewayResponse = await simulateGatewayAction(
      payment.gatewayId,
      action,
    );
  } catch (error) {
    const unknown =
      error instanceof GatewayRequestError &&
      error.outcome === "UNKNOWN";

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

      await prisma.paymentEvent.create({
        data: {
          paymentId: payment.id,
          type: "GATEWAY_UNEXPECTED_RESPONSE",
          description:
            "O gateway retornou uma resposta diferente da esperada. O pagamento foi mantido em processamento para verificação.",
          metadata: {
            action,
            gatewayId: gatewayResponse.id,
            gatewayStatus: gatewayResponse.status,
            expectedStatus: expectedStatus.toLowerCase(),
          },
        },
      });
    });

    if (error instanceof GatewayRequestError) {
      throw new AppError(
        error.outcome === "NOT_SENT"
          ? "O serviço de pagamento não está configurado corretamente."
          : error.outcome === "REJECTED"
            ? "O gateway rejeitou a ação solicitada."
            : "Não foi possível confirmar o resultado da ação no gateway.",
        getGatewayErrorStatus(error),
      );
    }

    throw new AppError(
      "Não foi possível confirmar o resultado da ação no gateway.",
      502,
    );
  }

  // 4. Confere se o gateway respondeu exatamente o esperado.
  const expectedStatus = allowedTransitions[action];

  if (
    gatewayResponse.id !== payment.gatewayId ||
    gatewayResponse.status !== expectedStatus.toLowerCase()
  ) {
    await createPaymentEvent(
      prisma,
      payment.id,
      "GATEWAY_UNEXPECTED_RESPONSE",
      "O gateway retornou uma resposta diferente da esperada. O pagamento foi mantido em processamento para verificação.",
      {
        action,
        gatewayId: gatewayResponse.id,
        gatewayStatus: gatewayResponse.status,
        expectedStatus: expectedStatus.toLowerCase(),
      },
    );

    throw new AppError(
      "O gateway retornou uma resposta inesperada. O pagamento precisa ser verificado.",
      502,
    );
  }

  // 5. Persiste o resultado e atualiza os dados relacionados
  // dentro de uma única transação.
  try {
    return await prisma.$transaction(
      async (tx) => {
        const paymentUpdate = await tx.payment.updateMany({
          where: {
            id: payment.id,
            status: PaymentStatus.PROCESSING,
          },
          data: {
            status: expectedStatus,
            gatewayStatus: gatewayResponse.status,
          },
        });

        if (paymentUpdate.count !== 1) {
          throw new AppError(
            "O pagamento foi alterado durante o processamento.",
            409,
          );
        }

        // Confirma que o pedido ainda está pendente.
        const order = await tx.order.findFirst({
          where: {
            id: payment.orderId,
            status: OrderStatus.PENDING,
          },
          include: {
            items: {
              select: {
                productId: true,
              },
            },
          },
        });

        if (!order) {
          throw new AppError(
            "O pedido não está mais disponível para esta operação.",
            409,
          );
        }

        if (action === "approve") {
          const now = new Date();

          // O pedido precisa continuar dentro do prazo.
          const orderUpdate = await tx.order.updateMany({
            where: {
              id: payment.orderId,
              status: OrderStatus.PENDING,
              expiresAt: {
                gt: now,
              },
            },
            data: {
              status: OrderStatus.PAID,
            },
          });

          if (orderUpdate.count !== 1) {
            throw new AppError(
              "O pedido expirou ou foi alterado durante a aprovação.",
              409,
            );
          }

          const productIds = order.items.map(
            (item) => item.productId,
          );

          // Todos os produtos precisam continuar reservados.
          const productUpdate = await tx.product.updateMany({
            where: {
              id: {
                in: productIds,
              },
              status: ProductStatus.RESERVED,
            },
            data: {
              status: ProductStatus.SOLD,
            },
          });

          if (productUpdate.count !== productIds.length) {
            throw new AppError(
              "Nem todos os produtos do pedido estavam reservados. A aprovação local foi revertida.",
              409,
            );
          }
        }

        await createPaymentEvent(
          tx,
          payment.id,
          "GATEWAY_ACTION_CONFIRMED",
          `Ação administrativa '${action}' confirmada pelo gateway.`,
          {
            action,
            gatewayStatus: gatewayResponse.status,
            simulated: gatewayResponse.simulated ?? null,
            environment: gatewayResponse.environment ?? null,
          },
        );

        return tx.payment.findUniqueOrThrow({
          where: { id: payment.id },
          select: paymentDetails,
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  } catch (error) {
    // O gateway já confirmou a ação. Se a transação falhou,
    // não podemos voltar o pagamento para PENDING.
    // Ele permanece PROCESSING para verificação/reconciliação.
    try {
      await prisma.paymentEvent.create({
        data: {
          paymentId: payment.id,
          type: "GATEWAY_ACTION_PERSISTENCE_FAILED",
          description:
            "O gateway confirmou a ação, mas não foi possível persistir o resultado localmente. O pagamento permanece em processamento e precisa ser verificado.",
          metadata: {
            action,
            gatewayStatus: gatewayResponse.status,
            error:
              error instanceof Error
                ? error.message
                : "Erro desconhecido",
          },
        },
      });
    } catch {
      // Não substituir o erro original caso o registro do evento também falhe.
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      throw new AppError(
        "O gateway confirmou a ação, mas houve uma alteração simultânea no pedido. O pagamento precisa ser verificado.",
        409,
      );
    }

    if (error instanceof AppError) {
      throw new AppError(
        "O gateway confirmou a ação, mas não foi possível atualizar os dados locais. O pagamento precisa ser verificado.",
        error.statusCode,
      );
    }

    throw new AppError(
      "O gateway confirmou a ação, mas não foi possível atualizar os dados locais. O pagamento precisa ser verificado.",
      500,
    );
  }
}