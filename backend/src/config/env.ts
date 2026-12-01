
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL não configurada."),
  JWT_SECRET: z.string().min(32, "JWT_SECRET deve possuir pelo menos 32 caracteres."),
  JWT_EXPIRES_IN: z.string().regex(/^\d+(s|m|h|d)$/, "JWT_EXPIRES_IN deve usar s, m, h ou d.").default("15m"),
  FRONTEND_URLS: z.string().default("http://localhost:5173").transform((value) => value.split(",").map((url) => url.trim())).pipe(z.array(z.string().url())),
  API_ORIGIN: z.string().url().optional(),
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  COOKIE_SECURE: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
  JUNTOS_SEFAZ_TOKEN: z.string().optional(),
  JUNTOS_SEFAZ_BASE_URL: z.string()
    .url()
    .default("https://www.juntosefaz.com.br/gateway/api/v1"),
}).superRefine((data, ctx) => {
  const secure = data.COOKIE_SECURE ?? data.NODE_ENV === "production";

  if (data.COOKIE_SAME_SITE === "none" && !secure) {
    ctx.addIssue({
      code: "custom",
      message: "Cookies com SameSite=None exigem Secure=true.",
      path: ["COOKIE_SECURE"],
    });
  }
});

const env = envSchema.safeParse(process.env);

if (!env.success) {
  console.error("Erro nas variáveis de ambiente:", env.error.issues);
  throw new Error("Configuração de ambiente inválida.");
}

export const config = env.data;
