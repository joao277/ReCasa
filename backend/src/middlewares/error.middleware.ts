import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError.js";
import { ZodError } from "zod";
import { Prisma } from "../generated/prisma/client.js";

export function errorMiddleware(
  error: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      status: "error",
      message: error.message,
    });
  }
  
  if (error instanceof ZodError) {
    return res.status(400).json({
      status: "error",
      message: "Dados inválidos.",
      errors: error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002":
        return res.status(409).json({
          status: "error",
          message: "Já existe um registro com esses dados.",
        });

      case "P2025":
        return res.status(404).json({
          status: "error",
          message: "Registro não encontrado.",
        });

      case "P2003":
        return res.status(409).json({
          status: "error",
          message: "Não foi possível realizar a operação devido a uma relação existente.",
        });
    }
  }
  
  console.error("Erro inesperado:", error);

  return res.status(500).json({
    status: "error",
    message: "Erro interno do servidor.",
  });
}