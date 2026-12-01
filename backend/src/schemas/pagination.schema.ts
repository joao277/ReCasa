import { z } from "zod";

export const paginationQuerySchema = z.object({
  page: z.coerce
    .number({ error: "Informe um número válido para a página." })
    .int({ error: "A página deve ser um número inteiro." })
    .min(1, { error: "A página deve ser maior ou igual a 1." })
    .default(1),

  limit: z.coerce
    .number({ error: "Informe um número válido para o limite." })
    .int({ error: "O limite deve ser um número inteiro." })
    .min(1, { error: "O limite deve ser maior ou igual a 1." })
    .max(50, { error: "O limite máximo é de 50 registros." })
    .default(10),
});

export type PaginationQueryDTO = z.infer<
  typeof paginationQuerySchema
>;