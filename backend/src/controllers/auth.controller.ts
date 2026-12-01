import type { Request, Response } from "express";
import { registerUser, loginUser } from "../services/auth.service.js";
import { prisma } from "../config/database.js";
import { authCookieOptions, clearAuthCookieOptions } from "../config/auth-cookie.js";
import { successResponse } from "../utils/http-response.js";

export async function register(req: Request, res: Response) {
  const user = await registerUser(req.body);

  return res.status(201).json(
    successResponse(user, "Usuário cadastrado com sucesso.")
  );
}

export async function login(req: Request, res: Response) {
  const { token, user } = await loginUser(req.body);

  res.cookie("recasa_token", token, authCookieOptions);

  return res.status(200).json(
    successResponse(user, "Login realizado com sucesso.")
  );
}

export async function getMe(req: Request, res: Response) {
  const user = await prisma.user.findUnique({
    where: {
      id: req.user!.id,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  });

  return res.status(200).json(
    successResponse(user)
  );
}

export async function logout(_req: Request, res: Response) {
  res.clearCookie("recasa_token", clearAuthCookieOptions);

  return res.status(200).json(
    successResponse(null, "Logout realizado com sucesso.")
  );
}
