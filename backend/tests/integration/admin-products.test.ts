import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "../../src/config/database.js";
import { createUser } from "../factories/user.factory.js";
import { createProduct } from "../factories/product.factory.js";
import { createAuthCookie } from "../helpers/auth.js";
import { apiRequest } from "../helpers/request.js";

const emailPrefix = "vitest-admin-products-";
const productPrefix = "Vitest Admin Products";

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

describe("Consultas administrativas de produtos - integração", () => {
  describe("Autorização", () => {
    it("exige autenticação para consultar produtos", async () => {
      const response = await apiRequest(
        "get",
        "/api/admin/products",
      );

      expect(response.status).toBe(401);
    });

    it("impede CUSTOMER de consultar produtos administrativamente", async () => {
      const customer = await createCustomerSession();

      const response = await apiRequest(
        "get",
        "/api/admin/products",
        customer.cookie,
      );

      expect(response.status).toBe(403);
    });

    it("permite ADMIN consultar produtos", async () => {
      const admin = await createAdminSession();

      const response = await apiRequest(
        "get",
        "/api/admin/products",
        admin.cookie,
      );

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("success");
    });
  });

  describe("Listagem", () => {
    it("lista produtos disponíveis, reservados e vendidos", async () => {
      const admin = await createAdminSession();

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
        "/api/admin/products?limit=50",
        admin.cookie,
      );

      expect(response.status).toBe(200);

      const names = response.body.data.map(
        (product: { name: string }) => product.name,
      );

      expect(names).toContain(`${productPrefix} Disponível`);
      expect(names).toContain(`${productPrefix} Reservado`);
      expect(names).toContain(`${productPrefix} Vendido`);
    });

    it("retorna imagens ordenadas junto aos produtos", async () => {
      const admin = await createAdminSession();

      const product = await createProduct({
        name: `${productPrefix} Imagens`,
        images: [
          "https://example.com/admin-imagem-1.jpg",
          "https://example.com/admin-imagem-2.jpg",
        ],
      });

      const response = await apiRequest(
        "get",
        "/api/admin/products",
        admin.cookie,
      );

      expect(response.status).toBe(200);

      const result = response.body.data.find(
        (item: { id: string }) => item.id === product.id,
      );

      expect(result).toBeDefined();
      expect(result.images).toHaveLength(2);
      expect(result.images[0].position).toBe(0);
      expect(result.images[0].isMain).toBe(true);
      expect(result.images[1].position).toBe(1);
    });

    it("filtra produtos por status", async () => {
      const admin = await createAdminSession();

      await createProduct({
        name: `${productPrefix} Filtro Disponível`,
        status: "AVAILABLE",
      });

      await createProduct({
        name: `${productPrefix} Filtro Reservado`,
        status: "RESERVED",
      });

      const response = await apiRequest(
        "get",
        "/api/admin/products?status=RESERVED",
        admin.cookie,
      );

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].status).toBe("RESERVED");
    });

    it("realiza busca por nome sem diferenciar maiúsculas e minúsculas", async () => {
      const admin = await createAdminSession();

      await createProduct({
        name: `${productPrefix} Geladeira`,
      });

      await createProduct({
        name: `${productPrefix} Microondas`,
      });

      const response = await apiRequest(
        "get",
        "/api/admin/products?search=gElAdEiRa",
        admin.cookie,
      );

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].name).toContain("Geladeira");
    });

    it("aplica paginação e retorna metadados", async () => {
      const admin = await createAdminSession();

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
        "/api/admin/products?search=Paginação&page=2&limit=2",
        admin.cookie,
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
  });

  describe("Validação", () => {
    it("rejeita status inválido", async () => {
      const admin = await createAdminSession();

      const response = await apiRequest(
        "get",
        "/api/admin/products?status=INVALID",
        admin.cookie,
      );

      expect(response.status).toBe(400);
    });

    it("rejeita parâmetros de paginação inválidos", async () => {
      const admin = await createAdminSession();

      const response = await apiRequest(
        "get",
        "/api/admin/products?page=0&limit=100",
        admin.cookie,
      );

      expect(response.status).toBe(400);
    });

    it("rejeita busca acima de 120 caracteres", async () => {
      const admin = await createAdminSession();

      const search = "a".repeat(121);

      const response = await apiRequest(
        "get",
        `/api/admin/products?search=${search}`,
        admin.cookie,
      );

      expect(response.status).toBe(400);
    });
  });
});