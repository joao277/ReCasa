import { randomUUID } from "node:crypto";
import { prisma } from "../../src/config/database.js";
import type { UserRole } from "../../src/generated/prisma/client.js";

interface CreateUserOptions {
  name?: string;
  email?: string;
  role?: UserRole;
}

export async function createUser(
  options: CreateUserOptions = {}
) {
  return prisma.user.create({
    data: {
      name: options.name ?? "Usuário de Teste",
      email:
        options.email ??
        `vitest-user-${randomUUID()}@example.com`,
      passwordHash: "hash-de-teste",
      role: options.role ?? "CUSTOMER",
    },
  });
}