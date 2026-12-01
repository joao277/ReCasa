import { z } from "zod";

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

export const listOrdersQuerySchema = z.object({
  page: z.coerce
    .number({ error: "Informe um número válido para a página." })
    .int({ error: "A página deve ser um número inteiro." })
    .min(1, { error: "A página deve ser maior ou igual a 1." })
    .default(1),

  limit: z.coerce
    .number({ error: "Informe um número válido para o limite." })
    .int({ error: "O limite deve ser um número inteiro." })
    .min(1, { error: "O limite deve ser maior ou igual a 1." })
    .max(50, { error: "O limite máximo é de 50 pedidos." })
    .default(10),
});

export type CreateOrderDTO = z.infer<typeof createOrderSchema>;
export type ListOrdersQueryDTO = z.infer<typeof listOrdersQuerySchema>;