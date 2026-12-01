import "dotenv/config";
import { prisma } from "../config/database.js";
import { registerSchema } from "../schemas/auth.schema.js";
import { hashPassword } from "../utils/password.js";

async function main() {
  const adminData = registerSchema.safeParse({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });

  if (!adminData.success) {
    const errors = adminData.error.issues
      .map((issue) => issue.message)
      .join("\n");

    throw new Error(`Dados do ADMIN inválidos:\n${errors}`);
  }

  const { name, email, password } = adminData.data;

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser?.role === "ADMIN") {
    console.log("Este administrador já existe. Nenhuma alteração foi realizada.");
    return;
  }

  if (existingUser) {
    throw new Error(
      "Este e-mail já pertence a um CUSTOMER. Nenhuma alteração foi realizada."
    );
  }

  const passwordHash = await hashPassword(password);

  await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: "ADMIN",
    },
  });

  console.log("ADMIN criado com sucesso.");
}

main()
  .catch((error: unknown) => {
    console.error("Erro ao inicializar ADMIN:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
