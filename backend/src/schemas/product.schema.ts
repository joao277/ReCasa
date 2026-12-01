import { z } from "zod";

const productImagesSchema = z
  .array(
    z
      .string()
      .url("Cada imagem deve possuir uma URL válida.")
      .max(2048, "A URL da imagem é muito longa.")
      .refine(
        (value) => value.startsWith("http://") || value.startsWith("https://"),
        "A imagem deve utilizar HTTP ou HTTPS."
      )
  )
  .max(8, "O produto pode possuir no máximo 8 imagens.")
  .refine(
    (images) => new Set(images).size === images.length,
    "Não é permitido cadastrar URLs de imagem repetidas."
  )
  .default([]);

export const createProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "O nome do produto é obrigatório.")
    .max(120, "O nome deve ter no máximo 120 caracteres."),

  description: z
    .string()
    .trim()
    .min(1, "A descrição do produto é obrigatória."),

  price: z
    .number({
      error: "O preço deve ser um número.",
    })
    .positive("O preço deve ser maior que zero."),

  condition: z.enum(["EXCELLENT", "GOOD", "FAIR"], {
    error: "A condição do produto é inválida.",
  }),

  images: productImagesSchema,
});

export const listProductsQuerySchema = z.object({
  page: z.coerce
    .number({ error: "Informe um número válido para a página." })
    .int({ error: "A página deve ser um número inteiro." })
    .min(1, { error: "A página deve ser maior ou igual a 1." })
    .default(1),

  limit: z.coerce
    .number({ error: "Informe um número válido para o limite." })
    .int({ error: "O limite deve ser um número inteiro." })
    .min(1, { error: "O limite deve ser maior ou igual a 1." })
    .max(50, { error: "O limite máximo é de 50 produtos." })
    .default(10),

  search: z.string()
    .trim()
    .max(120, { error: "A busca deve ter no máximo 120 caracteres." })
    .optional(),
});

export const productIdSchema = z.object({
  id: z.uuid("O ID do produto deve ser um UUID válido."),
});

export const updateProductSchema = createProductSchema
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "Informe pelo menos um campo para atualizar.",
    }
  );

export type UpdateProductDTO = z.infer<typeof updateProductSchema>;
export type ListProductsQueryDTO = z.infer<typeof listProductsQuerySchema>;
export type CreateProductDTO = z.infer<typeof createProductSchema>;
