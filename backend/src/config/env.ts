import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL não configurada."),
  JWT_SECRET: z.string().min(32, "JWT_SECRET deve possuir pelo menos 32 caracteres."),
  JWT_EXPIRES_IN: z.string().default("15m"),
  JUNTOS_SEFAZ_TOKEN: z.string().optional(),
  JUNTOS_SEFAZ_BASE_URL: z.string().url().default("https://www.juntosefaz.com.br/gateway/api/v1"),
});

const env = envSchema.safeParse(process.env);

if (!env.success) {
  console.error("Erro nas variáveis de ambiente:", env.error.issues);
  throw new Error("Configuração de ambiente inválida.");
}

export const config = env.data;