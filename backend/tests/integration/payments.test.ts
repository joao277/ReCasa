
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../src/config/database.js";
import { createUser } from "../factories/user.factory.js";
import { createProduct } from "../factories/product.factory.js";
import { createAuthCookie } from "../helpers/auth.js";
import { apiRequest } from "../helpers/request.js";

const emailPrefix = "vitest-payments-";
const productPrefix = "Vitest Pagamento Produto";

const gatewayStatus: Record<string, string> = {
  approve: "approved",
  decline: "declined",
  cancel: "cancelled",
  expire: "expired",
};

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

async function createTestOrder(cookie: string) {
  const product = await createProduct({
    name: `${productPrefix} ${randomUUID()}`,
    price: 450,
  });

  const response = await apiRequest(
    "post",
    "/api/orders",
    cookie,
  ).send({
    productIds: [product.id],
  });

  expect(response.status).toBe(201);

  return {
    product,
    order: response.body.data,
  };
}

async function createPixPayment(
  cookie: string,
  orderId: string,
  key = `vitest-${randomUUID()}`,
) {
  return apiRequest(
    "post",
    `/api/payments/orders/${orderId}/pix`,
    cookie,
  )
    .set("Idempotency-Key", key)
    .send({});
}

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      const path = url.pathname;

      if (path.endsWith("/pix")) {
        return new Response(
          JSON.stringify({
            id: `gateway-${randomUUID()}`,
            status: "pending",
            pix_code: "00020101021226850014BR.GOV.BCB.PIX",
            amount: 450,
            environment: "test",
            simulated: true,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }

      const match = path.match(
        /\/pix\/([^/]+)\/(approve|decline|cancel|expire)$/,
      );

      if (!match) {
        return new Response(
          JSON.stringify({ message: "Rota não encontrada." }),
          { status: 404 },
        );
      }

      const [, gatewayId, action] = match;

      return new Response(
        JSON.stringify({
          id: decodeURIComponent(gatewayId),
          status: gatewayStatus[action],
          environment: "test",
          simulated: true,
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    }),
  );
});

afterEach(async () => {
  vi.unstubAllGlobals();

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

describe("Pagamentos - integração", () => {
  describe("Criação de pagamento Pix", () => {
    it("exige autenticação", async () => {
      const { cookie } = await createCustomerSession();
      const { order } = await createTestOrder(cookie);

      const response = await apiRequest(
        "post",
        `/api/payments/orders/${order.id}/pix`,
      ).send({});

      expect(response.status).toBe(401);
    });

    it("exige chave de idempotência", async () => {
      const { cookie } = await createCustomerSession();
      const { order } = await createTestOrder(cookie);

      const response = await apiRequest(
        "post",
        `/api/payments/orders/${order.id}/pix`,
        cookie,
      ).send({});

      expect(response.status).toBe(400);
    });

    it("rejeita chave de idempotência inválida", async () => {
      const { cookie } = await createCustomerSession();
      const { order } = await createTestOrder(cookie);

      const response = await apiRequest(
        "post",
        `/api/payments/orders/${order.id}/pix`,
        cookie,
      )
        .set("Idempotency-Key", "chave inválida!")
        .send({});

      expect(response.status).toBe(400);
    });

    it("cria pagamento Pix e registra evento", async () => {
      const { cookie } = await createCustomerSession();
      const { order } = await createTestOrder(cookie);

      const response = await createPixPayment(
        cookie,
        order.id,
      );

      expect(response.status).toBe(201);
      expect(response.body.status).toBe("success");
      expect(response.body.data.status).toBe("PENDING");
      expect(response.body.data.method).toBe("PIX");
      expect(Number(response.body.data.amount)).toBe(450);
      expect(response.body.data.pixCode).toBeDefined();
      expect(response.body.data.gatewayId).toBeDefined();

      expect(response.body.data.events.length).toBeGreaterThan(0);

      const paymentInDatabase = await prisma.payment.findUnique({
        where: { id: response.body.data.id },
      });

      expect(paymentInDatabase?.status).toBe("PENDING");
    });

    it("retorna o mesmo pagamento quando a chave é reutilizada", async () => {
      const { cookie } = await createCustomerSession();
      const { order } = await createTestOrder(cookie);
      const key = `vitest-${randomUUID()}`;

      const firstResponse = await createPixPayment(
        cookie,
        order.id,
        key,
      );

      const secondResponse = await createPixPayment(
        cookie,
        order.id,
        key,
      );

      expect(firstResponse.status).toBe(201);
      expect(secondResponse.status).toBe(201);
      expect(secondResponse.body.data.id).toBe(
        firstResponse.body.data.id,
      );

      const paymentCount = await prisma.payment.count({
        where: { orderId: order.id },
      });

      expect(paymentCount).toBe(1);
    });

    it("impede reutilizar a mesma chave em outro pedido", async () => {
      const { cookie } = await createCustomerSession();
      const firstOrder = await createTestOrder(cookie);
      const secondOrder = await createTestOrder(cookie);
      const key = `vitest-${randomUUID()}`;

      const firstResponse = await createPixPayment(
        cookie,
        firstOrder.order.id,
        key,
      );

      const secondResponse = await createPixPayment(
        cookie,
        secondOrder.order.id,
        key,
      );

      expect(firstResponse.status).toBe(201);
      expect(secondResponse.status).toBe(409);
    });

    it("impede criar outro pagamento enquanto existe um ativo", async () => {
      const { cookie } = await createCustomerSession();
      const { order } = await createTestOrder(cookie);

      const firstResponse = await createPixPayment(
        cookie,
        order.id,
      );

      const secondResponse = await createPixPayment(
        cookie,
        order.id,
      );

      expect(firstResponse.status).toBe(201);
      expect(secondResponse.status).toBe(409);
    });

    it("não permite pagar pedido de outro usuário", async () => {
      const owner = await createCustomerSession();
      const otherUser = await createCustomerSession();
      const { order } = await createTestOrder(owner.cookie);

      const response = await createPixPayment(
        otherUser.cookie,
        order.id,
      );

      expect(response.status).toBe(404);
    });

    it("não permite pagar pedido inexistente", async () => {
      const { cookie } = await createCustomerSession();

      const response = await createPixPayment(
        cookie,
        "00000000-0000-4000-8000-000000000000",
      );

      expect(response.status).toBe(404);
    });
  });

  describe("Consulta de pagamento", () => {
    it("permite consultar pagamento do próprio usuário", async () => {
      const { cookie } = await createCustomerSession();
      const { order } = await createTestOrder(cookie);

      const paymentResponse = await createPixPayment(
        cookie,
        order.id,
      );

      const paymentId = paymentResponse.body.data.id;

      const response = await apiRequest(
        "get",
        `/api/payments/${paymentId}`,
        cookie,
      );

      expect(response.status).toBe(200);
      expect(response.body.data.id).toBe(paymentId);
    });

    it("não permite consultar pagamento de outro usuário", async () => {
      const owner = await createCustomerSession();
      const otherUser = await createCustomerSession();
      const { order } = await createTestOrder(owner.cookie);

      const paymentResponse = await createPixPayment(
        owner.cookie,
        order.id,
      );

      const response = await apiRequest(
        "get",
        `/api/payments/${paymentResponse.body.data.id}`,
        otherUser.cookie,
      );

      expect(response.status).toBe(404);
    });

    it("permite que ADMIN consulte pagamento de outro usuário", async () => {
      const owner = await createCustomerSession();
      const admin = await createAdminSession();
      const { order } = await createTestOrder(owner.cookie);

      const paymentResponse = await createPixPayment(
        owner.cookie,
        order.id,
      );

      const response = await apiRequest(
        "get",
        `/api/payments/${paymentResponse.body.data.id}`,
        admin.cookie,
      );

      expect(response.status).toBe(200);
    });

    it("retorna 404 para pagamento inexistente", async () => {
      const { cookie } = await createCustomerSession();

      const response = await apiRequest(
        "get",
        "/api/payments/00000000-0000-4000-8000-000000000000",
        cookie,
      );

      expect(response.status).toBe(404);
    });

    it("rejeita ID de pagamento inválido", async () => {
      const { cookie } = await createCustomerSession();

      const response = await apiRequest(
        "get",
        "/api/payments/id-invalido",
        cookie,
      );

      expect(response.status).toBe(400);
    });
  });

  describe("Simulação administrativa", () => {
    it("impede CUSTOMER de simular pagamento", async () => {
      const customer = await createCustomerSession();
      const { order } = await createTestOrder(customer.cookie);

      const paymentResponse = await createPixPayment(
        customer.cookie,
        order.id,
      );

      const response = await apiRequest(
        "post",
        `/api/payments/${paymentResponse.body.data.id}/simulate`,
        customer.cookie,
      ).send({
        action: "approve",
      });

      expect(response.status).toBe(403);
    });

    it("rejeita ação de simulação inválida", async () => {
      const admin = await createAdminSession();
      const customer = await createCustomerSession();
      const { order } = await createTestOrder(customer.cookie);

      const paymentResponse = await createPixPayment(
        customer.cookie,
        order.id,
      );

      const response = await apiRequest(
        "post",
        `/api/payments/${paymentResponse.body.data.id}/simulate`,
        admin.cookie,
      ).send({
        action: "invalid",
      });

      expect(response.status).toBe(400);
    });

    it("aprova pagamento, atualiza pedido e vende produto", async () => {
      const admin = await createAdminSession();
      const customer = await createCustomerSession();
      const { product, order } = await createTestOrder(
        customer.cookie,
      );

      const paymentResponse = await createPixPayment(
        customer.cookie,
        order.id,
      );

      const paymentId = paymentResponse.body.data.id;

      const response = await apiRequest(
        "post",
        `/api/payments/${paymentId}/simulate`,
        admin.cookie,
      ).send({
        action: "approve",
      });

      expect(response.status).toBe(200);
      expect(response.body.data.status).toBe("APPROVED");

      const updatedOrder = await prisma.order.findUnique({
        where: { id: order.id },
      });

      const updatedProduct = await prisma.product.findUnique({
        where: { id: product.id },
      });

      expect(updatedOrder?.status).toBe("PAID");
      expect(updatedProduct?.status).toBe("SOLD");
    });

    it("registra pagamento recusado sem liberar automaticamente o produto", async () => {
      const admin = await createAdminSession();
      const customer = await createCustomerSession();
      const { product, order } = await createTestOrder(
        customer.cookie,
      );

      const paymentResponse = await createPixPayment(
        customer.cookie,
        order.id,
      );

      const response = await apiRequest(
        "post",
        `/api/payments/${paymentResponse.body.data.id}/simulate`,
        admin.cookie,
      ).send({
        action: "decline",
      });

      expect(response.status).toBe(200);
      expect(response.body.data.status).toBe("DECLINED");

      const updatedOrder = await prisma.order.findUnique({
        where: { id: order.id },
      });

      const updatedProduct = await prisma.product.findUnique({
        where: { id: product.id },
      });

      expect(updatedOrder?.status).toBe("PENDING");
      expect(updatedProduct?.status).toBe("RESERVED");
    });

    it("permite cancelar pedido após pagamento cancelado e libera produto", async () => {
      const admin = await createAdminSession();
      const customer = await createCustomerSession();
      const { product, order } = await createTestOrder(
        customer.cookie,
      );

      const paymentResponse = await createPixPayment(
        customer.cookie,
        order.id,
      );

      const simulationResponse = await apiRequest(
        "post",
        `/api/payments/${paymentResponse.body.data.id}/simulate`,
        admin.cookie,
      ).send({
        action: "cancel",
      });

      expect(simulationResponse.status).toBe(200);
      expect(simulationResponse.body.data.status).toBe("CANCELLED");

      const cancelOrderResponse = await apiRequest(
        "patch",
        `/api/orders/${order.id}/cancel`,
        customer.cookie,
      );

      expect(cancelOrderResponse.status).toBe(200);
      expect(cancelOrderResponse.body.data.status).toBe("CANCELLED");

      const updatedProduct = await prisma.product.findUnique({
        where: { id: product.id },
      });

      expect(updatedProduct?.status).toBe("AVAILABLE");
    });

    it("impede duas ações simultâneas no mesmo pagamento", async () => {
      const admin = await createAdminSession();
      const customer = await createCustomerSession();
      const { order } = await createTestOrder(customer.cookie);

      const paymentResponse = await createPixPayment(
        customer.cookie,
        order.id,
      );

      const paymentId = paymentResponse.body.data.id;

      let notifyGatewayStarted!: () => void;
      const gatewayStarted = new Promise<void>((resolve) => {
        notifyGatewayStarted = resolve;
      });

      let releaseGateway!: (response: Response) => void;
      const gatewayGate = new Promise<Response>((resolve) => {
        releaseGateway = resolve;
      });

      vi.mocked(fetch).mockImplementationOnce(async () => {
        notifyGatewayStarted();
        return gatewayGate;
      });

      const firstRequest = apiRequest(
        "post",
        `/api/payments/${paymentId}/simulate`,
        admin.cookie,
      ).send({
        action: "approve",
      }).then((response) => response);

      await gatewayStarted;

      const secondResponse = await apiRequest(
        "post",
        `/api/payments/${paymentId}/simulate`,
        admin.cookie,
      ).send({
        action: "approve",
      });

      expect(secondResponse.status).toBe(409);

      releaseGateway(
        new Response(
          JSON.stringify({
            id: paymentResponse.body.data.gatewayId,
            status: "approved",
            environment: "test",
            simulated: true,
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

      const firstResponse = await firstRequest;

      expect(firstResponse.status).toBe(200);
      expect(firstResponse.body.data.status).toBe("APPROVED");

      const paymentCount = await prisma.payment.count({
        where: { orderId: order.id },
      });

      expect(paymentCount).toBe(1);
    });

    it("mantém o pagamento em PROCESSING quando a aprovação local não pode ser concluída", async () => {
      const admin = await createAdminSession();
      const customer = await createCustomerSession();
      const { product, order } = await createTestOrder(
        customer.cookie,
      );

      const paymentResponse = await createPixPayment(
        customer.cookie,
        order.id,
      );

      const paymentId = paymentResponse.body.data.id;

      // Simula uma inconsistência externa:
      // o produto deixou de estar reservado antes da aprovação local.
      await prisma.product.update({
        where: { id: product.id },
        data: { status: "AVAILABLE" },
      });

      const response = await apiRequest(
        "post",
        `/api/payments/${paymentId}/simulate`,
        admin.cookie,
      ).send({
        action: "approve",
      });

      expect(response.status).toBe(409);

      const updatedPayment = await prisma.payment.findUnique({
        where: { id: paymentId },
      });

      const updatedOrder = await prisma.order.findUnique({
        where: { id: order.id },
      });

      const updatedProduct = await prisma.product.findUnique({
        where: { id: product.id },
      });

      expect(updatedPayment?.status).toBe("PROCESSING");
      expect(updatedOrder?.status).toBe("PENDING");
      expect(updatedProduct?.status).toBe("AVAILABLE");

      const event = await prisma.paymentEvent.findFirst({
        where: {
          paymentId,
          type: "GATEWAY_ACTION_PERSISTENCE_FAILED",
        },
      });

      expect(event).not.toBeNull();
    });

    it("impede nova simulação após pagamento recusado", async () => {
      const admin = await createAdminSession();
      const customer = await createCustomerSession();
      const { product, order } = await createTestOrder(customer.cookie);

      const paymentResponse = await createPixPayment(
        customer.cookie,
        order.id,
      );

      const paymentId = paymentResponse.body.data.id;

      const firstResponse = await apiRequest(
        "post",
        `/api/payments/${paymentId}/simulate`,
        admin.cookie,
      ).send({
        action: "decline",
      });

      expect(firstResponse.status).toBe(200);
      expect(firstResponse.body.data.status).toBe("DECLINED");

      const secondResponse = await apiRequest(
        "post",
        `/api/payments/${paymentId}/simulate`,
        admin.cookie,
      ).send({
        action: "approve",
      });

      expect(secondResponse.status).toBe(409);

      const updatedPayment = await prisma.payment.findUnique({
        where: { id: paymentId },
      });

      const updatedOrder = await prisma.order.findUnique({
        where: { id: order.id },
      });

      const updatedProduct = await prisma.product.findUnique({
        where: { id: product.id },
      });

      expect(updatedPayment?.status).toBe("DECLINED");
      expect(updatedOrder?.status).toBe("PENDING");
      expect(updatedProduct?.status).toBe("RESERVED");
    });

    it("impede cancelar pedido enquanto existe pagamento pendente", async () => {
      const customer = await createCustomerSession();
      const { product, order } = await createTestOrder(customer.cookie);

      await createPixPayment(customer.cookie, order.id);

      const response = await apiRequest(
        "patch",
        `/api/orders/${order.id}/cancel`,
        customer.cookie,
      );

      expect(response.status).toBe(409);

      const updatedOrder = await prisma.order.findUnique({
        where: { id: order.id },
      });

      const updatedProduct = await prisma.product.findUnique({
        where: { id: product.id },
      });

      expect(updatedOrder?.status).toBe("PENDING");
      expect(updatedProduct?.status).toBe("RESERVED");
    });

    it("impede cancelar pedido após pagamento aprovado", async () => {
      const admin = await createAdminSession();
      const customer = await createCustomerSession();
      const { product, order } = await createTestOrder(customer.cookie);

      const paymentResponse = await createPixPayment(
        customer.cookie,
        order.id,
      );

      const paymentId = paymentResponse.body.data.id;

      const approvalResponse = await apiRequest(
        "post",
        `/api/payments/${paymentId}/simulate`,
        admin.cookie,
      ).send({
        action: "approve",
      });

      expect(approvalResponse.status).toBe(200);

      const cancellationResponse = await apiRequest(
        "patch",
        `/api/orders/${order.id}/cancel`,
        customer.cookie,
      );

      expect(cancellationResponse.status).toBe(409);

      const updatedOrder = await prisma.order.findUnique({
        where: { id: order.id },
      });

      const updatedProduct = await prisma.product.findUnique({
        where: { id: product.id },
      });

      expect(updatedOrder?.status).toBe("PAID");
      expect(updatedProduct?.status).toBe("SOLD");
    });
  });
});
