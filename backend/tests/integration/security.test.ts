
import { afterEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import { prisma } from "../../src/config/database.js";
import { createUser } from "../factories/user.factory.js";
import { createAuthCookie } from "../helpers/auth.js";

const emailPrefix = "vitest-security-";

afterEach(async () => {
  await prisma.user.deleteMany({
    where: {
      email: {
        startsWith: emailPrefix,
      },
    },
  });
});

describe("Proteção CSRF", () => {
  it("rejeita alteração autenticada sem Origin", async () => {
    const user = await createUser({
      email: `${emailPrefix}${crypto.randomUUID()}@example.com`,
    });

    const response = await request(app)
      .post("/api/orders")
      .set("Cookie", createAuthCookie(user.id))
      .send({});

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(
      "Origem da requisição não permitida."
    );
  });

  it("permite prosseguir quando Origin está na lista autorizada", async () => {
    const user = await createUser({
      email: `${emailPrefix}${crypto.randomUUID()}@example.com`,
    });

    const response = await request(app)
      .post("/api/orders")
      .set("Cookie", createAuthCookie(user.id))
      .set("Origin", "http://localhost:5173")
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Dados inválidos.");
  });
});
