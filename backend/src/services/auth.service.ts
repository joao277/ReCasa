import { prisma } from "../config/database.js";
import type { RegisterDTO } from "../schemas/auth.schema.js";
import { hashPassword } from "../utils/password.js";
import { AppError } from "../utils/AppError.js";
import { comparePassword } from "../utils/password.js";
import { generateToken } from "../utils/jwt.js";
import type { LoginDTO } from "../schemas/auth.schema.js";

export async function registerUser(data: RegisterDTO) {
  const passwordHash = await hashPassword(data.password);

  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      passwordHash,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  });

  return user;
}

export async function loginUser(data: LoginDTO) {
  const user = await prisma.user.findUnique({
    where: {
      email: data.email,
    },
  });

  if (!user) {
    throw new AppError("E-mail ou senha inválidos.", 401);
  }

  const passwordMatches = await comparePassword(
    data.password,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw new AppError("E-mail ou senha inválidos.", 401);
  }

  const token = generateToken(user.id);

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    },
  };
}