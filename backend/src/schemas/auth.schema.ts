import { z } from "zod";

export const registerSchema = z.object({
  name: z.string()
    .trim()
    .min(2, "O nome deve possuir pelo menos 2 caracteres.")
    .max(100, "O nome deve possuir no máximo 100 caracteres."),

  email: z.string()
    .trim()
    .toLowerCase()
    .email("Informe um e-mail válido."),

  password: z.string()
    .min(8, "A senha deve possuir pelo menos 8 caracteres.")
    .refine(
      (password) => new TextEncoder().encode(password).length <= 72,
      "A senha é muito grande."
    ),
});

export const loginSchema = z.object({
  email: z.string()
    .trim()
    .toLowerCase()
    .email("Informe um e-mail válido."),

  password: z.string()
    .min(1, "A senha é obrigatória."),
});

export type RegisterDTO = z.infer<typeof registerSchema>;
export type LoginDTO = z.infer<typeof loginSchema>;