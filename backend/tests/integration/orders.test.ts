import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../src/config/database.js";
import { createUser } from "../factories/user.factory.js";
import { createProduct } from "../factories/product.factory.js";
import { createAuthCookie } from "../helpers/auth.js";
import { apiRequest } from "../helpers/request.js";

const emailPrefix = "vitest-orders-";
const productPrefix = "Vitest Pedido Produto";

async function createCustomerSession() {
  const user = await createUser({
    email: `${emailPrefix}${crypto.randomUUID()}@example.com`,
  });

  return {
    user,
    cookie: createAuthCookie(user.id),
  };
}

async function createAdminSession() {
  const user = await createUser({
    email: `${emailPrefix}admin-${crypto.randomUUID()}@example.com`,
    role: "ADMIN",
  });

  return {
    user,
    cookie: createAuthCookie(user.id),
  };
}

async function createOrderRequest(
  cookie: string,
  productIds: string[],
) {
  return apiRequest("post", "/api/orders", cookie)
    .send({ productIds });
}

afterEach(async () => {
  const users = await prisma.user.findMany({
    where: {
      email: { startsWith: emailPrefix },
    },
    select: { id: true },
  });

  const userIds = users.map((user) => user.id);

  if (userIds.length > 0) {
    const orders = await prisma.order.findMany({
      where: { userId: { in: userIds } },
      select: { id: true },
    });

    const orderIds = orders.map((order) => order.id);

    if (orderIds.length > 0) {
      await prisma.payment.deleteMany({
        where: { orderId: { in: orderIds } },
      });

      await prisma.orderItem.deleteMany({
        where: { orderId: { in: orderIds } },
      });

      await prisma.order.deleteMany({
        where: { id: { in: orderIds } },
      });
    }
  }

  await prisma.product.deleteMany({
    where: {
      name: { startsWith: productPrefix },
    },
  });

  await prisma.user.deleteMany({
    where: {
      email: { startsWith: emailPrefix },
    },
  });
});

describe("Pedidos - integração", () => {
  describe("Criação", () => {
    it("cria pedido e reserva os produtos", async () => {
      const { cookie } = await createCustomerSession();

      const product1 = await createProduct({
        name: `${productPrefix} 1`,
        price: 500,
      });

      const product2 = await createProduct({
        name: `${productPrefix} 2`,
        price: 300,
      });

      const response = await createOrderRequest(cookie, [
        product1.id,
        product2.id,
      ]);

      expect(response.status).toBe(201);
      expect(response.body.status).toBe("success");
      expect(response.body.data.status).toBe("PENDING");
      expect(Number(response.body.data.total)).toBe(800);
      expect(response.body.data.items).toHaveLength(2);

      const updatedProducts = await prisma.product.findMany({
        where: {
          id: { in: [product1.id, product2.id] },
        },
      });

      expect(
        updatedProducts.every((product) => product.status === "RESERVED"),
      ).toBe(true);
    });

    it("impede criação sem autenticação", async () => {
      const product = await createProduct({
        name: `${productPrefix} Sem Auth`,
      });

      const response = await apiRequest(
        "post",
        "/api/orders",
      ).send({
        productIds: [product.id],
      });

      expect(response.status).toBe(401);
    });

    it("rejeita pedido sem produtos", async () => {
      const { cookie } = await createCustomerSession();

      const response = await createOrderRequest(cookie, []);

      expect(response.status).toBe(400);
    });

    it("rejeita produtos duplicados no mesmo pedido", async () => {
      const { cookie } = await createCustomerSession();

      const product = await createProduct({
        name: `${productPrefix} Duplicado`,
      });

      const response = await createOrderRequest(cookie, [
        product.id,
        product.id,
      ]);

      expect(response.status).toBe(400);
    });

    it("retorna 404 quando um produto não existe", async () => {
      const { cookie } = await createCustomerSession();

      const response = await createOrderRequest(cookie, [
        "00000000-0000-4000-8000-000000000000",
      ]);

      expect(response.status).toBe(404);
    });

    it("impede pedido com produto indisponível", async () => {
      const { cookie } = await createCustomerSession();

      const product = await createProduct({
        name: `${productPrefix} Indisponível`,
        status: "SOLD",
      });

      const response = await createOrderRequest(cookie, [
        product.id,
      ]);

      expect(response.status).toBe(409);
    });
  });

  describe("Listagem e consulta", () => {
    it("lista somente pedidos do usuário autenticado", async () => {
      const firstUser = await createCustomerSession();
      const secondUser = await createCustomerSession();

      const product1 = await createProduct({
        name: `${productPrefix} Lista 1`,
      });

      const product2 = await createProduct({
        name: `${productPrefix} Lista 2`,
      });

      await createOrderRequest(firstUser.cookie, [product1.id]);
      await createOrderRequest(secondUser.cookie, [product2.id]);

      const response = await apiRequest(
        "get",
        "/api/orders",
        firstUser.cookie,
      );

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.pagination.totalItems).toBe(1);
      expect(response.body.data[0].userId).toBe(firstUser.user.id);
    });

    it("aplica paginação na listagem", async () => {
      const { cookie } = await createCustomerSession();

      const product1 = await createProduct({
        name: `${productPrefix} Paginação 1`,
      });

      const product2 = await createProduct({
        name: `${productPrefix} Paginação 2`,
      });

      await createOrderRequest(cookie, [product1.id]);
      await createOrderRequest(cookie, [product2.id]);

      const response = await apiRequest(
        "get",
        "/api/orders?page=1&limit=1",
        cookie,
      );

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.pagination).toMatchObject({
        page: 1,
        limit: 1,
        totalItems: 2,
        totalPages: 2,
      });
    });

    it("rejeita parâmetros de paginação inválidos", async () => {
      const { cookie } = await createCustomerSession();

      const response = await apiRequest(
        "get",
        "/api/orders?page=0&limit=100",
        cookie,
      );

      expect(response.status).toBe(400);
    });

    it("retorna pedido pertencente ao usuário", async () => {
      const { cookie } = await createCustomerSession();

      const product = await createProduct({
        name: `${productPrefix} Consulta`,
      });

      const orderResponse = await createOrderRequest(cookie, [
        product.id,
      ]);

      const orderId = orderResponse.body.data.id;

      const response = await apiRequest(
        "get",
        `/api/orders/${orderId}`,
        cookie,
      );

      expect(response.status).toBe(200);
      expect(response.body.data.id).toBe(orderId);
    });

    it("não permite consultar pedido de outro usuário", async () => {
      const owner = await createCustomerSession();
      const otherUser = await createCustomerSession();

      const product = await createProduct({
        name: `${productPrefix} Privacidade`,
      });

      const orderResponse = await createOrderRequest(owner.cookie, [
        product.id,
      ]);

      const response = await apiRequest(
        "get",
        `/api/orders/${orderResponse.body.data.id}`,
        otherUser.cookie,
      );

      expect(response.status).toBe(404);
    });

    it("rejeita ID de pedido que não seja UUID", async () => {
      const { cookie } = await createCustomerSession();

      const response = await apiRequest(
        "get",
        "/api/orders/id-invalido",
        cookie,
      );

      expect(response.status).toBe(400);
    });
  });

  describe("Cancelamento", () => {
    it("cancela pedido pendente e libera os produtos", async () => {
      const { cookie } = await createCustomerSession();

      const product = await createProduct({
        name: `${productPrefix} Cancelamento`,
      });

      const orderResponse = await createOrderRequest(cookie, [
        product.id,
      ]);

      const orderId = orderResponse.body.data.id;

      const response = await apiRequest(
        "patch",
        `/api/orders/${orderId}/cancel`,
        cookie,
      );

      expect(response.status).toBe(200);
      expect(response.body.data.status).toBe("CANCELLED");

      const updatedProduct = await prisma.product.findUnique({
        where: { id: product.id },
      });

      expect(updatedProduct?.status).toBe("AVAILABLE");
    });

    it("não permite cancelar pedido de outro usuário", async () => {
      const owner = await createCustomerSession();
      const otherUser = await createCustomerSession();

      const product = await createProduct({
        name: `${productPrefix} Cancelamento Privado`,
      });

      const orderResponse = await createOrderRequest(owner.cookie, [
        product.id,
      ]);

      const response = await apiRequest(
        "patch",
        `/api/orders/${orderResponse.body.data.id}/cancel`,
        otherUser.cookie,
      );

      expect(response.status).toBe(404);
    });

    it("não permite cancelar pedido que já foi cancelado", async () => {
      const { cookie } = await createCustomerSession();

      const product = await createProduct({
        name: `${productPrefix} Cancelamento Duplicado`,
      });

      const orderResponse = await createOrderRequest(cookie, [
        product.id,
      ]);

      const orderId = orderResponse.body.data.id;

      const firstResponse = await apiRequest(
        "patch",
        `/api/orders/${orderId}/cancel`,
        cookie,
      );

      const secondResponse = await apiRequest(
        "patch",
        `/api/orders/${orderId}/cancel`,
        cookie,
      );

      expect(firstResponse.status).toBe(200);
      expect(secondResponse.status).toBe(409);
    });
  });
});
