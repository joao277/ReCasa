
import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../src/config/database.js";
import { createUser } from "../factories/user.factory.js";
import { createProduct } from "../factories/product.factory.js";
import { createOrder } from "../factories/order.factory.js";
import { createAuthCookie } from "../helpers/auth.js";
import { apiRequest } from "../helpers/request.js";

const emailPrefix = "vitest-admin-queries-";
const productPrefix = "Vitest Admin Queries Produto";

async function createCustomerSession() {
  const user = await createUser({
    email: `${emailPrefix}${randomUUID()}@example.com`,
  });

  return {
    user,
    cookie: createAuthCookie(user.id),
  };
}

async function createAdminSession() {
  const user = await createUser({
    email: `${emailPrefix}admin-${randomUUID()}@example.com`,
    role: "ADMIN",
  });

  return {
    user,
    cookie: createAuthCookie(user.id),
  };
}

async function createTestOrder(userId: string) {
  const product = await createProduct({
    name: `${productPrefix} ${randomUUID()}`,
    price: 450,
  });

  const order = await createOrder({
    userId,
    productId: product.id,
  });

  return {
    product,
    order,
  };
}

async function createTestPayment(
  orderId: string,
  status: "PENDING" | "PROCESSING" | "APPROVED" | "DECLINED" | "CANCELLED" | "EXPIRED" | "FAILED" = "PENDING",
) {
  const payment = await prisma.payment.create({
    data: {
      orderId,
      amount: 450,
      method: "PIX",
      status,
      idempotencyKey: `vitest-${randomUUID()}`,
    },
  });

  await prisma.paymentEvent.create({
    data: {
      paymentId: payment.id,
      type: "TEST_EVENT",
      description: "Evento criado para teste administrativo.",
      metadata: {
        source: "integration-test",
      },
    },
  });

  return payment;
}

afterEach(async () => {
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

describe("Consultas administrativas - integração", () => {
  describe("Autorização", () => {
    it("exige autenticação para consultar pedidos", async () => {
      const response = await apiRequest(
        "get",
        "/api/admin/orders",
      );

      expect(response.status).toBe(401);
    });

    it("impede CUSTOMER de consultar pedidos", async () => {
      const customer = await createCustomerSession();

      const response = await apiRequest(
        "get",
        "/api/admin/orders",
        customer.cookie,
      );

      expect(response.status).toBe(403);
    });

    it("impede CUSTOMER de consultar pagamentos", async () => {
      const customer = await createCustomerSession();

      const response = await apiRequest(
        "get",
        "/api/admin/payments",
        customer.cookie,
      );

      expect(response.status).toBe(403);
    });
  });

  describe("Consultas administrativas de pedidos", () => {
    it("lista pedidos com informações do cliente e paginação", async () => {
      const customer = await createCustomerSession();
      const admin = await createAdminSession();

      await createTestOrder(customer.user.id);
      await createTestOrder(customer.user.id);

      const response = await apiRequest(
        "get",
        "/api/admin/orders?page=1&limit=1",
        admin.cookie,
      );

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("success");
      expect(response.body.data).toHaveLength(1);

      expect(response.body.data[0].user).toMatchObject({
        id: customer.user.id,
        email: customer.user.email,
      });

      expect(response.body.data[0]._count).toMatchObject({
        items: 1,
        payments: 0,
      });

      expect(response.body.pagination).toMatchObject({
        page: 1,
        limit: 1,
        totalItems: 2,
        totalPages: 2,
      });
    });

    it("filtra pedidos por status e permite ordenar", async () => {
      const customer = await createCustomerSession();
      const admin = await createAdminSession();

      const first = await createTestOrder(customer.user.id);
      const second = await createTestOrder(customer.user.id);

      await prisma.order.update({
        where: {
          id: first.order.id,
        },
        data: {
          status: "PAID",
        },
      });

      const response = await apiRequest(
        "get",
        "/api/admin/orders?status=PAID&sortBy=total&sortOrder=asc",
        admin.cookie,
      );

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].id).toBe(first.order.id);
      expect(response.body.data[0].status).toBe("PAID");

      const pendingResponse = await apiRequest(
        "get",
        "/api/admin/orders?status=PENDING",
        admin.cookie,
      );

      expect(pendingResponse.status).toBe(200);
      expect(pendingResponse.body.data).toHaveLength(1);
      expect(pendingResponse.body.data[0].id).toBe(second.order.id);
    });

    it("retorna detalhes do pedido com cliente, produtos e pagamentos", async () => {
      const customer = await createCustomerSession();
      const admin = await createAdminSession();

      const { product, order } = await createTestOrder(
        customer.user.id,
      );

      await createTestPayment(order.id);

      const response = await apiRequest(
        "get",
        `/api/admin/orders/${order.id}`,
        admin.cookie,
      );

      expect(response.status).toBe(200);
      expect(response.body.data.id).toBe(order.id);
      expect(response.body.data.user.email).toBe(
        customer.user.email,
      );
      expect(response.body.data.items).toHaveLength(1);
      expect(response.body.data.items[0].product.id).toBe(
        product.id,
      );
      expect(response.body.data.payments).toHaveLength(1);
      expect(response.body.data.payments[0].events).toHaveLength(1);
    });

    it("retorna 404 para pedido inexistente", async () => {
      const admin = await createAdminSession();

      const response = await apiRequest(
        "get",
        "/api/admin/orders/00000000-0000-4000-8000-000000000000",
        admin.cookie,
      );

      expect(response.status).toBe(404);
    });

    it("rejeita filtro de status inválido", async () => {
      const admin = await createAdminSession();

      const response = await apiRequest(
        "get",
        "/api/admin/orders?status=INVALID",
        admin.cookie,
      );

      expect(response.status).toBe(400);
    });
  });

  describe("Consultas administrativas de pagamentos", () => {
    it("lista pagamentos com filtro por status e método", async () => {
      const customer = await createCustomerSession();
      const admin = await createAdminSession();

      const first = await createTestOrder(customer.user.id);
      const second = await createTestOrder(customer.user.id);

      await createTestPayment(first.order.id, "PENDING");
      await createTestPayment(second.order.id, "APPROVED");

      const response = await apiRequest(
        "get",
        "/api/admin/payments?status=PENDING&method=PIX",
        admin.cookie,
      );

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].status).toBe("PENDING");
      expect(response.body.data[0].method).toBe("PIX");
      expect(response.body.data[0].order.user.email).toBe(
        customer.user.email,
      );
      expect(response.body.pagination.totalItems).toBe(1);
    });

    it("retorna detalhes do pagamento incluindo pedido, cliente e eventos", async () => {
      const customer = await createCustomerSession();
      const admin = await createAdminSession();

      const { order } = await createTestOrder(customer.user.id);
      const payment = await createTestPayment(order.id);

      const response = await apiRequest(
        "get",
        `/api/admin/payments/${payment.id}`,
        admin.cookie,
      );

      expect(response.status).toBe(200);
      expect(response.body.data.id).toBe(payment.id);
      expect(response.body.data.order.id).toBe(order.id);
      expect(response.body.data.order.user.email).toBe(
        customer.user.email,
      );
      expect(response.body.data.events).toHaveLength(1);
      expect(response.body.data.events[0]).toMatchObject({
        type: "TEST_EVENT",
        description: "Evento criado para teste administrativo.",
        metadata: {
          source: "integration-test",
        },
      });
    });

    it("retorna 404 para pagamento inexistente", async () => {
      const admin = await createAdminSession();

      const response = await apiRequest(
        "get",
        "/api/admin/payments/00000000-0000-4000-8000-000000000000",
        admin.cookie,
      );

      expect(response.status).toBe(404);
    });

    it("rejeita método de pagamento inválido", async () => {
      const admin = await createAdminSession();

      const response = await apiRequest(
        "get",
        "/api/admin/payments?method=CARD",
        admin.cookie,
      );

      expect(response.status).toBe(400);
    });

    it("rejeita ID de pagamento inválido", async () => {
      const admin = await createAdminSession();

      const response = await apiRequest(
        "get",
        "/api/admin/payments/id-invalido",
        admin.cookie,
      );

      expect(response.status).toBe(400);
    });
  });
});
