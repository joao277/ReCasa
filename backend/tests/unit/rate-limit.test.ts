
import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createRateLimiter } from "../../src/middlewares/rate-limit.middleware.js";

describe("Rate limiting", () => {
  it("retorna 429 quando o limite de requisições é excedido", async () => {
    const app = express();

    app.post(
      "/test",
      createRateLimiter(
        60_000,
        2,
        "Limite de requisições excedido.",
        false,
      ),
      (_req, res) => {
        res.status(200).json({ status: "success" });
      },
    );

    const first = await request(app).post("/test");
    const second = await request(app).post("/test");
    const third = await request(app).post("/test");

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(third.status).toBe(429);
    expect(third.body.message).toBe(
      "Limite de requisições excedido."
    );
  });
});
