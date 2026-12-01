import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";

describe("GET /api/health", () => {
  it("retorna status 200 quando a API está funcionando", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      status: "ok",
      message: "API do ReCasa funcionando!",
    });
  });
});

describe("GET /api/health/db", () => {
  it("retorna status 200 quando a conexão com o banco funciona", async () => {
    const response = await request(app).get("/api/health/db");

    expect(response.status).toBe(200);

    expect(response.body).toEqual({
      status: "ok",
      message: "Conexão com o banco de dados funcionando!",
    });
  });
});