import type { RequestHandler } from "express";
import { config } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

const allowedOrigins = new Set([
  ...config.FRONTEND_URLS,
  config.API_ORIGIN ?? `http://localhost:${config.PORT}`,
]);

const unsafeMethods = new Set([
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
]);

export const csrfProtection: RequestHandler = (
  req,
  _res,
  next,
) => {
  if (!unsafeMethods.has(req.method)) {
    return next();
  }

  const origin = req.get("origin");

  if (!origin || !allowedOrigins.has(origin)) {
    return next(
      new AppError("Origem da requisição não permitida.", 403)
    );
  }

  next();
};
