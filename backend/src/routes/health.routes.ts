import { Router } from "express";
import { prisma } from "../config/database.js";

const router = Router();

router.get("/", (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: "API do ReCasa funcionando!",
  });
});

router.get("/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      status: "ok",
      message: "Conexão com o banco de dados funcionando!",
    });
  } catch (error) {
    console.error("Erro ao conectar com o banco:", error);

    res.status(500).json({
      status: "error",
      message: "Não foi possível conectar ao banco de dados.",
    });
  }
});

export default router;