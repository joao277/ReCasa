import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";

import app from "../../src/app.js";
import { prisma } from "../../src/config/database.js";

const emailPrefix = `vitest-${randomUUID()}`;

function createTestEmail() {
  return `${emailPrefix}-${randomUUID()}@example.com`;
}

async function registerTestUser(email: string) {
  return request(app)
    .post("/api/auth/register")
    .set("Origin", "http://localhost:5173")
    .send({
      name: "Usuário de Teste",
      email,
      password: "senha123456",
    });
}

afterEach(async () => {
  await prisma.user.deleteMany({
    where: {
      email: {
        startsWith: emailPrefix,
      },
    },
  });
});

describe("Autenticação com PostgreSQL", () => {
  it("cadastra um usuário no banco de dados", async () => {
    const email = createTestEmail();

    const response = await registerTestUser(email);

    expect(response.status).toBe(201);
    expect(response.body.status).toBe("success");
    expect(response.body.data).toMatchObject({
      name: "Usuário de Teste",
      email,
      role: "CUSTOMER",
    });

    expect(response.body.data.id).toBeDefined();
    expect(response.body.data.passwordHash).toBeUndefined();
  });

  it("impede o cadastro de e-mail duplicado", async () => {
    const email = createTestEmail();

    const firstResponse = await registerTestUser(email);
    const secondResponse = await registerTestUser(email);

    expect(firstResponse.status).toBe(201);
    expect(secondResponse.status).toBe(409);
    expect(secondResponse.body.status).toBe("error");
  });

  it("realiza login e permite acessar a rota protegida", async () => {
    const email = createTestEmail();

    await registerTestUser(email);

    const agent = request.agent(app);

    const loginResponse = await agent
      .post("/api/auth/login")
      .set("Origin", "http://localhost:5173")
      .send({
        email,
        password: "senha123456",
      });

    expect(loginResponse.status).toBe(200);
    expect(loginResponse.body.status).toBe("success");
    expect(loginResponse.body.data.email).toBe(email);
    expect(loginResponse.headers["set-cookie"]).toBeDefined();

    const meResponse = await agent.get("/api/auth/me");

    expect(meResponse.status).toBe(200);
    expect(meResponse.body.data).toMatchObject({
      email,
      name: "Usuário de Teste",
      role: "CUSTOMER",
    });
  });

  it("rejeita login com senha incorreta", async () => {
    const email = createTestEmail();

    await registerTestUser(email);

    const response = await request(app)
      .post("/api/auth/login")
      .set("Origin", "http://localhost:5173")
      .send({
        email,
        password: "senha-incorreta",
      });

    expect(response.status).toBe(401);
    expect(response.body.status).toBe("error");
    expect(response.body.message).toBe("E-mail ou senha inválidos.");
  });

  it("impede acesso à rota protegida sem autenticação", async () => {
    const response = await request(app).get("/api/auth/me").set("Origin", "http://localhost:5173");

    expect(response.status).toBe(401);
    expect(response.body.status).toBe("error");
    expect(response.body.message).toBe("Autenticação necessária.");
  });

  it("realiza logout e encerra o acesso autenticado", async () => {
    const email = createTestEmail();

    await registerTestUser(email);

    const agent = request.agent(app);

    await agent
      .post("/api/auth/login")
      .set("Origin", "http://localhost:5173")
      .send({
        email,
        password: "senha123456",
      });

    const logoutResponse = await agent.post("/api/auth/logout").set("Origin", "http://localhost:5173");

    expect(logoutResponse.status).toBe(200);
    expect(logoutResponse.body.status).toBe("success");

    const meResponse = await agent.get("/api/auth/me");

    expect(meResponse.status).toBe(401);
  });
});