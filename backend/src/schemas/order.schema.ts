import { z } from "zod";
import { paginationQuerySchema } from "./pagination.schema.js";

export const createOrderSchema = z.object({
  productIds: z
    .array(z.uuid("Um dos IDs de produto é inválido."))
    .min(1, "Selecione pelo menos um produto.")
    .max(20, "Um pedido pode conter no máximo 20 produtos.")
    .superRefine((ids, ctx) => {
      if (new Set(ids).size !== ids.length) {
        ctx.addIssue({
          code: "custom",
          message: "O pedido não pode conter produtos duplicados.",
        });
      }
    }),
});

export const orderIdSchema = z.object({
  id: z.uuid("O ID do pedido deve ser um UUID válido."),
});

export const listOrdersQuerySchema = paginationQuerySchema;

export type CreateOrderDTO = z.infer<typeof createOrderSchema>;
export type ListOrdersQueryDTO = z.infer<typeof listOrdersQuerySchema>;