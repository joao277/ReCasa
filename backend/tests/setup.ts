import { config as loadEnv } from "dotenv";

loadEnv();
loadEnv({
  path: ".env.test",
  override: true,
});

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:5432/recasa_test?schema=public";

const databaseName = new URL(testDatabaseUrl).pathname
  .slice(1)
  .split("?")[0];

if (!/(^|[_-])test($|[_-])/i.test(databaseName)) {
  throw new Error(
    "O banco de testes deve possuir 'test' no nome. " +
    "Configure TEST_DATABASE_URL para um banco separado."
  );
}

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = testDatabaseUrl;

process.env.JWT_SECRET =
  "recasa-test-secret-key-with-more-than-32-characters";

process.env.JWT_EXPIRES_IN = "15m";
process.env.COOKIE_SECURE = "false";
process.env.JUNTOS_SEFAZ_TOKEN = "vitest-gateway-token";