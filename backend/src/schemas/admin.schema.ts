import { z } from "zod";
import { paginationQuerySchema } from "./pagination.schema.js";

export const adminOrdersQuerySchema = paginationQuerySchema.extend({
  status: z.enum([
    "PENDING",
    "PAID",
    "CANCELLED",
    "EXPIRED",
  ]).optional(),

  sortBy: z.enum([
    "createdAt",
    "updatedAt",
    "total",
    "status",
  ]).default("createdAt"),

  sortOrder: z.enum([
    "asc",
    "desc",
  ]).default("desc"),
});

export const adminPaymentsQuerySchema = paginationQuerySchema.extend({
  status: z.enum([
    "PENDING",
    "PROCESSING",
    "APPROVED",
    "DECLINED",
    "CANCELLED",
    "EXPIRED",
    "FAILED",
  ]).optional(),

  method: z.enum([
    "PIX",
  ]).optional(),

  sortBy: z.enum([
    "createdAt",
    "updatedAt",
    "amount",
    "status",
  ]).default("createdAt"),

  sortOrder: z.enum([
    "asc",
    "desc",
  ]).default("desc"),
});

export const adminProductsQuerySchema = paginationQuerySchema.extend({
  status: z.enum([
    "AVAILABLE",
    "RESERVED",
    "SOLD",
  ]).optional(),

  search: z.string()
    .trim()
    .max(120, {
      error: "A busca deve ter no máximo 120 caracteres.",
    })
    .optional(),
});

export type AdminOrdersQueryDTO = z.infer<typeof adminOrdersQuerySchema>;
export type AdminPaymentsQueryDTO = z.infer<typeof adminPaymentsQuerySchema>;
export type AdminProductsQueryDTO = z.infer<typeof adminProductsQuerySchema>;