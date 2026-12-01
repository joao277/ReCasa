import type { Request, Response } from "express";
import { registerUser, loginUser } from "../services/auth.service.js";
import { prisma } from "../config/database.js";

export async function register(req: Request, res: Response) {
  const user = await registerUser(req.body);

  return res.status(201).json({
    status: "success",
    message: "Usuário cadastrado com sucesso.",
    data: user,
  });
}

export async function login(req: Request, res: Response) {
  const { token, user } = await loginUser(req.body);

  res.cookie("recasa_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 15 * 60 * 1000,
    path: "/",
  });

  return res.status(200).json({
    status: "success",
    message: "Login realizado com sucesso.",
    data: user,
  });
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

  return res.status(200).json({
    status: "success",
    data: user,
  });
}

export async function logout(_req: Request, res: Response) {
  res.clearCookie("recasa_token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  return res.status(200).json({
    status: "success",
    message: "Logout realizado com sucesso.",
  });
}