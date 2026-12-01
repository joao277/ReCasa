
import { rateLimit } from "express-rate-limit";
import { errorResponse } from "../utils/http-response.js";
import { config } from "../config/env.js";

export function createRateLimiter(
  windowMs: number,
  limit: number,
  message: string,
  skipInTest = true,
) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => skipInTest && config.NODE_ENV === "test",
    handler: (_req, res) => {
      return res.status(429).json(
        errorResponse(message)
      );
    },
  });
}

export const loginRateLimit = createRateLimiter(
  15 * 60 * 1000,
  10,
  "Muitas tentativas de login. Tente novamente mais tarde.",
);

export const registerRateLimit = createRateLimiter(
  60 * 60 * 1000,
  5,
  "Muitas tentativas de cadastro. Tente novamente mais tarde.",
);

export const paymentRateLimit = createRateLimiter(
  15 * 60 * 1000,
  20,
  "Muitas requisições de pagamento. Tente novamente mais tarde.",
);
