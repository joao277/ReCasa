
import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../src/config/database.js";
import { expirePendingOrders } from "../../src/services/order-expiration.service.js";
import { createUser } from "../factories/user.factory.js";
import { createProduct } from "../factories/product.factory.js";
import { createAuthCookie } from "../helpers/auth.js";
import { apiRequest } from "../helpers/request.js";

const emailPrefix = "vitest-expiration-";
const productPrefix = "Vitest Expiração Produto";

async function createExpiredOrder(withPayment = false, gatewayId: string | null = `gateway-${randomUUID()}`) {
  const user = await createUser({
    email: `${emailPrefix}${randomUUID()}@example.com`,
  });

  const cookie = createAuthCookie(user.id);

  const product = await createProduct({
    name: `${productPrefix} ${randomUUID()}`,
    price: 450,
  });

  const orderResponse = await apiRequest(
    "post",
    "/api/orders",
    cookie,
  ).send({
    productIds: [product.id],
  });

  expect(orderResponse.status).toBe(201);

  const order = await prisma.order.update({
    where: {
      id: orderResponse.body.data.id,
    },
    data: {
      expiresAt: new Date(Date.now() - 60 * 1000),
    },
  });

  let payment = null;

  if (withPayment) {
    payment = await prisma.payment.create({
      data: {
        orderId: order.id,
        amount: order.total,
        idempotencyKey: `vitest-${randomUUID()}`,
        gatewayId,
        status: "PENDING",
      },
    });
  }

  return {
    order,
    product,
    payment,
  };
}

afterEach(async () => {
  vi.unstubAllGlobals();

  const users = await prisma.user.findMany({
    where: {
      email: {
        startsWith: emailPrefix,
      },
    },
    select: {
      id: true,
    },
  });

  const userIds = users.map((user) => user.id);

  if (userIds.length > 0) {
    const orders = await prisma.order.findMany({
      where: {
        userId: {
          in: userIds,
        },
      },
      select: {
        id: true,
      },
    });

    const orderIds = orders.map((order) => order.id);

    if (orderIds.length > 0) {
      await prisma.payment.deleteMany({
        where: {
          orderId: {
            in: orderIds,
          },
        },
      });

      await prisma.orderItem.deleteMany({
        where: {
          orderId: {
            in: orderIds,
          },
        },
      });

      await prisma.order.deleteMany({
        where: {
          id: {
            in: orderIds,
          },
        },
      });
    }
  }

  await prisma.product.deleteMany({
    where: {
      name: {
        startsWith: productPrefix,
      },
    },
  });

  await prisma.user.deleteMany({
    where: {
      email: {
        startsWith: emailPrefix,
      },
    },
  });
});

describe("Expiração automática de pedidos", () => {
  it("expira pedido sem pagamento e libera produto", async () => {
    const { order, product } = await createExpiredOrder();

    const result = await expirePendingOrders();

    const updatedOrder = await prisma.order.findUnique({
      where: {
        id: order.id,
      },
    });

    const updatedProduct = await prisma.product.findUnique({
      where: {
        id: product.id,
      },
    });

    expect(result.expiredOrders).toBe(1);
    expect(updatedOrder?.status).toBe("EXPIRED");
    expect(updatedProduct?.status).toBe("AVAILABLE");
  });

  it("expira pagamento confirmado pelo gateway e libera produto", async () => {
    const { order, product, payment } = await createExpiredOrder(true);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            id: payment!.gatewayId,
            status: "expired",
            environment: "test",
            simulated: true,
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
            },
          },
        );
      }),
    );

    const result = await expirePendingOrders();

    const updatedPayment = await prisma.payment.findUnique({
      where: {
        id: payment!.id,
      },
    });

    const updatedOrder = await prisma.order.findUnique({
      where: {
        id: order.id,
      },
    });

    const updatedProduct = await prisma.product.findUnique({
      where: {
        id: product.id,
      },
    });

    expect(result.expiredPayments).toBe(1);
    expect(result.expiredOrders).toBe(1);
    expect(updatedPayment?.status).toBe("EXPIRED");
    expect(updatedOrder?.status).toBe("EXPIRED");
    expect(updatedProduct?.status).toBe("AVAILABLE");
  });

  it("mantém pagamento em PROCESSING quando o resultado do gateway é desconhecido", async () => {
    const { order, product, payment } = await createExpiredOrder(true);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("Falha de comunicação");
      }),
    );

    const result = await expirePendingOrders();

    const updatedPayment = await prisma.payment.findUnique({
      where: {
        id: payment!.id,
      },
    });

    const updatedOrder = await prisma.order.findUnique({
      where: {
        id: order.id,
      },
    });

    const updatedProduct = await prisma.product.findUnique({
      where: {
        id: product.id,
      },
    });

    expect(result.expiredOrders).toBe(0);
    expect(updatedPayment?.status).toBe("PROCESSING");
    expect(updatedOrder?.status).toBe("PENDING");
    expect(updatedProduct?.status).toBe("RESERVED");

    const event = await prisma.paymentEvent.findFirst({
      where: {
        paymentId: payment!.id,
        type: "AUTOMATIC_EXPIRATION_RESULT_UNKNOWN",
      },
    });

    expect(event).not.toBeNull();
  });

  it("retorna pagamento para PENDING quando o gateway rejeita definitivamente a expiração", async () => {
    const { order, product, payment } = await createExpiredOrder(true);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            message: "Ação rejeitada",
          }),
          {
            status: 422,
            headers: {
              "Content-Type": "application/json",
            },
          },
        );
      }),
    );

    await expirePendingOrders();

    const updatedPayment = await prisma.payment.findUnique({
      where: {
        id: payment!.id,
      },
    });

    const updatedOrder = await prisma.order.findUnique({
      where: {
        id: order.id,
      },
    });

    const updatedProduct = await prisma.product.findUnique({
      where: {
        id: product.id,
      },
    });

    expect(updatedPayment?.status).toBe("PENDING");
    expect(updatedOrder?.status).toBe("PENDING");
    expect(updatedProduct?.status).toBe("RESERVED");

    const event = await prisma.paymentEvent.findFirst({
      where: {
        paymentId: payment!.id,
        type: "AUTOMATIC_EXPIRATION_REJECTED",
      },
    });

    expect(event).not.toBeNull();
  });

  it("mantém pagamento em PROCESSING quando o gateway retorna resposta inesperada", async () => {
    const { order, product, payment } = await createExpiredOrder(true);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            id: payment!.gatewayId,
            status: "approved",
            environment: "test",
            simulated: true,
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
            },
          },
        );
      }),
    );

    await expirePendingOrders();

    const updatedPayment = await prisma.payment.findUnique({
      where: {
        id: payment!.id,
      },
    });

    const updatedOrder = await prisma.order.findUnique({
      where: {
        id: order.id,
      },
    });

    const updatedProduct = await prisma.product.findUnique({
      where: {
        id: product.id,
      },
    });

    expect(updatedPayment?.status).toBe("PROCESSING");
    expect(updatedOrder?.status).toBe("PENDING");
    expect(updatedProduct?.status).toBe("RESERVED");

    const event = await prisma.paymentEvent.findFirst({
      where: {
        paymentId: payment!.id,
        type: "AUTOMATIC_EXPIRATION_UNEXPECTED_RESPONSE",
      },
    });

    expect(event).not.toBeNull();
  });

  it("mantém em PROCESSING e registra evento quando pagamento não possui identificação no gateway", async () => {
    const { order, product, payment } = await createExpiredOrder(true, null);

    const result = await expirePendingOrders();

    const updatedPayment = await prisma.payment.findUnique({
      where: {
        id: payment!.id,
      },
    });

    const updatedOrder = await prisma.order.findUnique({
      where: {
        id: order.id,
      },
    });

    const updatedProduct = await prisma.product.findUnique({
      where: {
        id: product.id,
      },
    });

    expect(result.expiredOrders).toBe(0);
    expect(updatedPayment?.status).toBe("PROCESSING");
    expect(updatedOrder?.status).toBe("PENDING");
    expect(updatedProduct?.status).toBe("RESERVED");

    const events = await prisma.paymentEvent.findMany({
      where: {
        paymentId: payment!.id,
        type: "AUTOMATIC_EXPIRATION_MISSING_GATEWAY_ID",
      },
    });

    expect(events).toHaveLength(1);

    await expirePendingOrders();

    const eventsAfterRetry = await prisma.paymentEvent.findMany({
      where: {
        paymentId: payment!.id,
        type: "AUTOMATIC_EXPIRATION_MISSING_GATEWAY_ID",
      },
    });

    expect(eventsAfterRetry).toHaveLength(1);
  });

  it("continua processando outros pedidos quando a liberação de um pedido falha", async () => {
    const firstOrder = await createExpiredOrder();
    const secondOrder = await createExpiredOrder();

    await prisma.product.update({
      where: {
        id: firstOrder.product.id,
      },
      data: {
        status: "AVAILABLE",
      },
    });

    const result = await expirePendingOrders();

    const firstUpdatedOrder = await prisma.order.findUnique({
      where: {
        id: firstOrder.order.id,
      },
    });

    const secondUpdatedOrder = await prisma.order.findUnique({
      where: {
        id: secondOrder.order.id,
      },
    });

    const secondUpdatedProduct = await prisma.product.findUnique({
      where: {
        id: secondOrder.product.id,
      },
    });

    expect(result.failedOrders).toBe(1);
    expect(result.expiredOrders).toBe(1);
    expect(firstUpdatedOrder?.status).toBe("PENDING");
    expect(secondUpdatedOrder?.status).toBe("EXPIRED");
    expect(secondUpdatedProduct?.status).toBe("AVAILABLE");
  });
});
