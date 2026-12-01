import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError.js";
import { ZodError } from "zod";
import { Prisma } from "../generated/prisma/client.js";
import { errorResponse } from "../utils/http-response.js";

export function errorMiddleware(
  error: Error,
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof AppError) {
    return res.status(error.statusCode).json(
      errorResponse(error.message)
    );
  }

  if (error instanceof ZodError) {
    return res.status(400).json(
      errorResponse(
        "Dados inválidos.",
        error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      )
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case "P2002":
        return res.status(409).json(
          errorResponse("Já existe um registro com esses dados.")
        );

      case "P2025":
        return res.status(404).json(
          errorResponse("Registro não encontrado.")
        );

      case "P2003":
        return res.status(409).json(
          errorResponse(
            "Não foi possível realizar a operação devido a uma relação existente."
          )
        );
    }
  }

  console.error("Erro inesperado:", error);

  return res.status(500).json(
    errorResponse("Erro interno do servidor.")
  );
}
