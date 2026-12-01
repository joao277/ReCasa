import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../src/config/database.js";
import { createUser } from "../factories/user.factory.js";
import { createProduct } from "../factories/product.factory.js";
import { createOrder } from "../factories/order.factory.js";
import { createAuthCookie } from "../helpers/auth.js";
import { apiRequest } from "../helpers/request.js";

const emailPrefix = "vitest-products-";
const productPrefix = "Vitest Produto";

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

async function createCustomerSession() {
  const user = await createUser({
    email: `${emailPrefix}customer-${crypto.randomUUID()}@example.com`,
    role: "CUSTOMER",
  });

  return {
    user,
    cookie: createAuthCookie(user.id),
  };
}

afterEach(async () => {
  const orders = await prisma.order.findMany({
    where: {
      user: {
        email: {
          startsWith: emailPrefix,
        },
      },
    },
    select: {
      id: true,
    },
  });

  const orderIds = orders.map((order) => order.id);

  if (orderIds.length > 0) {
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

describe("Produtos - integração", () => {
  describe("Criação", () => {
    it("permite que ADMIN cadastre um produto com imagens", async () => {
      const { cookie } = await createAdminSession();

      const response = await apiRequest(
        "post",
        "/api/products",
        cookie
      ).send({
        name: `${productPrefix} Criado`,
        description: "Micro-ondas revisado e funcionando.",
        price: 599.9,
        condition: "GOOD",
        images: [
          "https://example.com/imagem-1.jpg",
          "https://example.com/imagem-2.jpg",
        ],
      });

      expect(response.status).toBe(201);
      expect(response.body.name).toBe(`${productPrefix} Criado`);
      expect(response.body.status).toBe("AVAILABLE");
      expect(response.body.images).toHaveLength(2);

      expect(response.body.images[0]).toMatchObject({
        position: 0,
        isMain: true,
      });

      expect(response.body.images[1]).toMatchObject({
        position: 1,
        isMain: false,
      });
    });

    it("impede criação sem autenticação", async () => {
      const response = await apiRequest(
        "post",
        "/api/products"
      ).send({
        name: `${productPrefix} Sem Auth`,
        description: "Descrição.",
        price: 100,
        condition: "GOOD",
      });

      expect(response.status).toBe(401);
    });

    it("impede CUSTOMER de cadastrar produtos", async () => {
      const { cookie } = await createCustomerSession();

      const response = await apiRequest(
        "post",
        "/api/products",
        cookie
      ).send({
        name: `${productPrefix} Customer`,
        description: "Descrição.",
        price: 100,
        condition: "GOOD",
      });

      expect(response.status).toBe(403);
    });

    it("rejeita dados inválidos", async () => {
      const { cookie } = await createAdminSession();

      const response = await apiRequest(
        "post",
        "/api/products",
        cookie
      ).send({
        name: "",
        description: "",
        price: -10,
        condition: "INVALID",
        images: ["url-invalida"],
      });

      expect(response.status).toBe(400);
      expect(response.body.status).toBe("error");
    });

    it("rejeita imagens duplicadas", async () => {
      const { cookie } = await createAdminSession();

      const image = "https://example.com/imagem.jpg";

      const response = await apiRequest(
        "post",
        "/api/products",
        cookie
      ).send({
        name: `${productPrefix} Imagens Duplicadas`,
        description: "Descrição.",
        price: 100,
        condition: "GOOD",
        images: [image, image],
      });

      expect(response.status).toBe(400);
    });

    it("rejeita preço com mais de duas casas decimais", async () => {
      const { cookie } = await createAdminSession();

      const response = await apiRequest(
        "post",
        "/api/products",
        cookie
      ).send({
        name: `${productPrefix} Preço Inválido`,
        description: "Descrição.",
        price: 10.999,
        condition: "GOOD",
      });

      expect(response.status).toBe(400);
    });

    it("rejeita preço acima do limite do banco", async () => {
      const { cookie } = await createAdminSession();

      const response = await apiRequest(
        "post",
        "/api/products",
        cookie
      ).send({
        name: `${productPrefix} Preço Muito Alto`,
        description: "Descrição.",
        price: 100_000_000,
        condition: "GOOD",
      });

      expect(response.status).toBe(400);
    });

    it("aceita preço com duas casas decimais", async () => {
      const { cookie } = await createAdminSession();

      const response = await apiRequest(
        "post",
        "/api/products",
        cookie
      ).send({
        name: `${productPrefix} Preço Válido`,
        description: "Descrição.",
        price: 599.90,
        condition: "GOOD",
      });

      expect(response.status).toBe(201);
      expect(Number(response.body.price)).toBe(599.90);
    });
  });

  describe("Listagem e catálogo", () => {
    it("lista somente produtos disponíveis", async () => {
      await createProduct({
        name: `${productPrefix} Disponível`,
        status: "AVAILABLE",
      });

      await createProduct({
        name: `${productPrefix} Reservado`,
        status: "RESERVED",
      });

      await createProduct({
        name: `${productPrefix} Vendido`,
        status: "SOLD",
      });

      const response = await apiRequest(
        "get",
        "/api/products"
      );

      expect(response.status).toBe(200);

      const names = response.body.data.map(
        (product: { name: string }) => product.name
      );

      expect(names).toContain(`${productPrefix} Disponível`);
      expect(names).not.toContain(`${productPrefix} Reservado`);
      expect(names).not.toContain(`${productPrefix} Vendido`);
    });

    it("realiza busca por nome", async () => {
      await createProduct({
        name: `${productPrefix} Geladeira`,
      });

      await createProduct({
        name: `${productPrefix} Microondas`,
      });

      const response = await apiRequest(
        "get",
        "/api/products?search=Geladeira"
      );

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].name).toContain("Geladeira");
    });

    it("aplica paginação e retorna metadados", async () => {
      await createProduct({
        name: `${productPrefix} Paginação 1`,
      });

      await createProduct({
        name: `${productPrefix} Paginação 2`,
      });

      await createProduct({
        name: `${productPrefix} Paginação 3`,
      });

      const response = await apiRequest(
        "get",
        "/api/products?search=Paginação&page=2&limit=2"
      );

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);

      expect(response.body.pagination).toMatchObject({
        page: 2,
        limit: 2,
        totalItems: 3,
        totalPages: 2,
      });
    });

    it("rejeita parâmetros de paginação inválidos", async () => {
      const response = await apiRequest(
        "get",
        "/api/products?page=0&limit=100"
      );

      expect(response.status).toBe(400);
    });
  });

  describe("Consulta individual", () => {
    it("retorna produto com suas imagens", async () => {
      const product = await createProduct({
        name: `${productPrefix} Consulta`,
        images: [
          "https://example.com/consulta-1.jpg",
          "https://example.com/consulta-2.jpg",
        ],
      });

      const response = await apiRequest(
        "get",
        `/api/products/${product.id}`
      );

      expect(response.status).toBe(200);
      expect(response.body.data.id).toBe(product.id);
      expect(response.body.data.images).toHaveLength(2);
    });

    it("retorna 404 para produto inexistente", async () => {
      const response = await apiRequest(
        "get",
        "/api/products/00000000-0000-4000-8000-000000000000"
      );

      expect(response.status).toBe(404);
    });

    it("rejeita ID que não seja UUID", async () => {
      const response = await apiRequest(
        "get",
        "/api/products/id-invalido"
      );

      expect(response.status).toBe(400);
    });
  });

  describe("Atualização", () => {
    it("atualiza dados do produto", async () => {
      const { cookie } = await createAdminSession();

      const product = await createProduct({
        name: `${productPrefix} Antes`,
      });

      const response = await apiRequest(
        "patch",
        `/api/products/${product.id}`,
        cookie
      ).send({
        name: `${productPrefix} Depois`,
        price: 750,
      });

      expect(response.status).toBe(200);
      expect(response.body.data.name).toBe(`${productPrefix} Depois`);
      expect(Number(response.body.data.price)).toBe(750);
    });

    it("preserva imagens quando o campo não é enviado", async () => {
      const { cookie } = await createAdminSession();

      const product = await createProduct({
        name: `${productPrefix} Preservar Imagens`,
        images: ["https://example.com/preservada.jpg"],
      });

      const response = await apiRequest(
        "patch",
        `/api/products/${product.id}`,
        cookie
      ).send({
        name: `${productPrefix} Imagens Preservadas`,
      });

      expect(response.status).toBe(200);
      expect(response.body.data.images).toHaveLength(1);
      expect(response.body.data.images[0].url).toBe(
        "https://example.com/preservada.jpg"
      );
    });

    it("substitui as imagens quando um novo array é enviado", async () => {
      const { cookie } = await createAdminSession();

      const product = await createProduct({
        name: `${productPrefix} Substituir Imagens`,
        images: ["https://example.com/antiga.jpg"],
      });

      const response = await apiRequest(
        "patch",
        `/api/products/${product.id}`,
        cookie
      ).send({
        images: [
          "https://example.com/nova-1.jpg",
          "https://example.com/nova-2.jpg",
        ],
      });

      expect(response.status).toBe(200);
      expect(response.body.data.images).toHaveLength(2);
      expect(response.body.data.images[0].url).toBe(
        "https://example.com/nova-1.jpg"
      );
      expect(response.body.data.images[0].isMain).toBe(true);
    });

    it("remove todas as imagens quando recebe array vazio", async () => {
      const { cookie } = await createAdminSession();

      const product = await createProduct({
        name: `${productPrefix} Remover Imagens`,
        images: ["https://example.com/remover.jpg"],
      });

      const response = await apiRequest(
        "patch",
        `/api/products/${product.id}`,
        cookie
      ).send({
        images: [],
      });

      expect(response.status).toBe(200);
      expect(response.body.data.images).toHaveLength(0);
    });

    it("rejeita atualização sem campos", async () => {
      const { cookie } = await createAdminSession();

      const product = await createProduct({
        name: `${productPrefix} Sem Alteração`,
      });

      const response = await apiRequest(
        "patch",
        `/api/products/${product.id}`,
        cookie
      ).send({});

      expect(response.status).toBe(400);
    });

    it("impede atualização de produto reservado", async () => {
      const { cookie } = await createAdminSession();

      const product = await createProduct({
        name: `${productPrefix} Reservado Atualização`,
        status: "RESERVED",
      });

      const response = await apiRequest(
        "patch",
        `/api/products/${product.id}`,
        cookie
      ).send({
        name: `${productPrefix} Alterado`,
      });

      expect(response.status).toBe(409);
    });

    it("rejeita atualização com preço acima de duas casas decimais", async () => {
      const { cookie } = await createAdminSession();

      const product = await createProduct({
        name: `${productPrefix} Preço Atualização`,
      });

      const response = await apiRequest(
        "patch",
        `/api/products/${product.id}`,
        cookie
      ).send({
        price: 15.999,
      });

      expect(response.status).toBe(400);
    });
  });

  describe("Exclusão", () => {
    it("impede exclusão sem autenticação", async () => {
      const product = await createProduct({
        name: `${productPrefix} Exclusão Sem Auth`,
      });

      const response = await apiRequest(
        "delete",
        `/api/products/${product.id}`
      );

      expect(response.status).toBe(401);
    });

    it("permite ADMIN excluir produto disponível sem pedidos", async () => {
      const { cookie } = await createAdminSession();

      const product = await createProduct({
        name: `${productPrefix} Excluir`,
      });

      const response = await apiRequest(
        "delete",
        `/api/products/${product.id}`,
        cookie
      );

      expect(response.status).toBe(200);

      const deletedProduct = await prisma.product.findUnique({
        where: { id: product.id },
      });

      expect(deletedProduct).toBeNull();
    });

    it("impede CUSTOMER de excluir produto", async () => {
      const { cookie } = await createCustomerSession();

      const product = await createProduct({
        name: `${productPrefix} Customer Excluir`,
      });

      const response = await apiRequest(
        "delete",
        `/api/products/${product.id}`,
        cookie
      );

      expect(response.status).toBe(403);
    });

    it("impede exclusão de produto vinculado a pedido", async () => {
      const { user, cookie } = await createAdminSession();

      const product = await createProduct({
        name: `${productPrefix} Vinculado`,
      });

      await createOrder({
        userId: user.id,
        productId: product.id,
      });

      const response = await apiRequest(
        "delete",
        `/api/products/${product.id}`,
        cookie
      );

      expect(response.status).toBe(409);
    });

    it("impede exclusão de produto reservado", async () => {
      const { cookie } = await createAdminSession();

      const product = await createProduct({
        name: `${productPrefix} Reservado Exclusão`,
        status: "RESERVED",
      });

      const response = await apiRequest(
        "delete",
        `/api/products/${product.id}`,
        cookie
      );

      expect(response.status).toBe(409);
    });
  });
});