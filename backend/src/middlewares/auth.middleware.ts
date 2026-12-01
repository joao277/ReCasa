import type { RequestHandler } from "express";
import { prisma } from "../config/database.js";
import { verifyToken } from "../utils/jwt.js";
import { AppError } from "../utils/AppError.js";
import type { UserRole } from "../generated/prisma/client.js";

export const authenticate: RequestHandler = async (req, _res, next) => {
  const token = req.cookies?.recasa_token;

  if (!token) {
    return next(new AppError("Autenticação necessária.", 401));
  }

  let decoded;

  try {
    decoded = verifyToken(token);
  } catch {
    return next(new AppError("Token inválido ou expirado.", 401));
  }

  if (typeof decoded === "string" || typeof decoded.sub !== "string") {
    return next(new AppError("Token inválido.", 401));
  }

  const user = await prisma.user.findUnique({
    where: {
      id: decoded.sub,
    },
    select: {
      id: true,
      role: true,
    },
  });

  if (!user) {
    return next(new AppError("Usuário não encontrado.", 401));
  }

  req.user = {
    id: user.id,
    role: user.role,
  };

  next();
};

export function authorize(...allowedRoles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError("Autenticação necessária.", 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError("Você não tem permissão para realizar esta operação.", 403));
    }

    next();
  };
}