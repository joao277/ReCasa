import cors from "cors";
import { config } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

const allowedOrigins = new Set([
  ...config.FRONTEND_URLS,
  config.API_ORIGIN ?? `http://localhost:${config.PORT}`,
]);

export const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }

    return callback(
      new AppError("Origem não permitida pelo CORS.", 403)
    );
  },

  credentials: true,

  methods: [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "Idempotency-Key",
  ],
});
