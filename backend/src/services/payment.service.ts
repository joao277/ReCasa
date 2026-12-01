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

export async function createPixPayment(
  userId: string,
  orderId: string,
  idempotencyKey: string,
) {
  if (!idempotencyKey?.trim()) {
    throw new AppError("A chave de idempotência é obrigatória.", 400);
  }

  const existingPayment = await prisma.payment.findUnique({
    where: { idempotencyKey },
    include: { order: true },
  });

  if (existingPayment) {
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

  const payment = await prisma.$transaction(
    async (tx) => {
      const order = await tx.order.findFirst({
        where: {
          id: orderId,
          userId,
        },
        include: {
          items: true,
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
        throw new AppError("O prazo para pagamento deste pedido expirou.", 409);
      }

      const activePayment = await tx.payment.findFirst({
        where: {
          orderId,
          status: {
            in: [PaymentStatus.PENDING, PaymentStatus.PROCESSING],
          },
        },
      });

      if (activePayment) {
        throw new AppError(
          "Este pedido já possui um pagamento em andamento.",
          409,
        );
      }

      const amount = Number(order.total);

      const createdPayment = await tx.payment.create({
        data: {
          orderId,
          amount: new Prisma.Decimal(amount),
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

      return createdPayment;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    },
  );

  let gatewayPayment;

  try {
    gatewayPayment = await createGatewayPix(
      Number(payment.amount),
      payment.id,
    );
  } catch (error) {
    if (!(error instanceof GatewayRequestError)) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.PROCESSING },
      });

      await prisma.paymentEvent.create({
        data: {
          paymentId: payment.id,
          type: "GATEWAY_RESULT_UNKNOWN",
          description:
            "Ocorreu um erro inesperado durante a comunicação com o gateway. O resultado da solicitação não pôde ser confirmado.",
        },
      });

      throw new AppError(
        "Não foi possível confirmar o resultado da solicitação de pagamento.",
        502,
      );
    }

    const failed = error.outcome === "NOT_SENT" ||
      error.outcome === "REJECTED";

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
        failed ? "GATEWAY_REQUEST_FAILED" : "GATEWAY_RESULT_UNKNOWN",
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

    return updatedPayment;
  }

  const gatewayStatus = gatewayPayment.status;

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
          pixExpiresAt: payment.createdAt
            ? undefined
            : undefined,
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

  let gatewayResponse;

  try {
    gatewayResponse = await simulateGatewayAction(
      payment.gatewayId,
      action,
    );
  } catch (error) {
    if (error instanceof GatewayRequestError) {
      if (error.outcome === "UNKNOWN") {
        await prisma.$transaction(async (tx) => {
          await tx.payment.update({
            where: { id: payment.id },
            data: { status: PaymentStatus.PROCESSING },
          });

          await createPaymentEvent(
            tx,
            payment.id,
            "GATEWAY_ACTION_RESULT_UNKNOWN",
            "O resultado da ação administrativa não pôde ser confirmado pelo gateway.",
            {
              action,
              httpStatus: error.httpStatus ?? null,
            },
          );
        });
      } else {
        await prisma.paymentEvent.create({
          data: {
            paymentId: payment.id,
            type: "GATEWAY_ACTION_REJECTED",
            description: error.message,
            metadata: {
              action,
              outcome: error.outcome,
              httpStatus: error.httpStatus ?? null,
            },
          },
        });
      }

      throw new AppError(
        error.outcome === "NOT_SENT"
          ? "O serviço de pagamento não está configurado corretamente."
          : "Não foi possível concluir a ação no gateway.",
        getGatewayErrorStatus(error),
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
        "GATEWAY_ACTION_RESULT_UNKNOWN",
        "Ocorreu um erro inesperado durante a ação administrativa. O resultado precisa ser verificado.",
        { action },
      );
    });

    throw new AppError(
      "Não foi possível confirmar o resultado da ação no gateway.",
      502,
    );
  }

  const expectedStatus = allowedTransitions[action];

  if (
    gatewayResponse.id !== payment.gatewayId ||
    gatewayResponse.status !== expectedStatus.toLowerCase()
  ) {
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.PROCESSING },
      });

      await createPaymentEvent(
        tx,
        payment.id,
        "GATEWAY_UNEXPECTED_RESPONSE",
        "O gateway retornou uma resposta diferente da esperada para a ação solicitada.",
        {
          action,
          gatewayId: gatewayResponse.id,
          gatewayStatus: gatewayResponse.status,
          expectedStatus: expectedStatus.toLowerCase(),
        },
      );
    });

    throw new AppError(
      "O gateway retornou uma resposta inesperada. O pagamento precisa ser verificado.",
      502,
    );
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        const updatedPayment = await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: expectedStatus,
            gatewayStatus: gatewayResponse.status,
          },
          select: paymentDetails,
        });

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

        if (action === "approve") {
          await tx.order.update({
            where: { id: payment.orderId },
            data: { status: OrderStatus.PAID },
          });

          await tx.product.updateMany({
            where: {
              orderItems: {
                some: {
                  orderId: payment.orderId,
                },
              },
              status: ProductStatus.RESERVED,
            },
            data: {
              status: ProductStatus.SOLD,
            },
          });
        }

        return updatedPayment;
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  } catch {
    await prisma.paymentEvent.create({
      data: {
        paymentId: payment.id,
        type: "GATEWAY_ACTION_PERSISTENCE_FAILED",
        description:
          "O gateway confirmou a ação, mas houve uma falha ao persistir o resultado localmente. É necessária reconciliação.",
        metadata: {
          action,
          gatewayStatus: gatewayResponse.status,
        },
      },
    });

    throw new AppError(
      "O gateway confirmou a ação, mas não foi possível atualizar o pagamento localmente. É necessária verificação.",
      500,
    );
  }
}