import type { Request, Response } from "express";
import { createPixPayment, getPaymentById, simulatePayment } from "../services/payment.service.js";
import { idempotencyKeySchema } from "../schemas/payment.schema.js";

export async function postPixPayment(
  req: Request<{ orderId: string }>,
  res: Response
) {
  const key = idempotencyKeySchema.safeParse(
    req.header("Idempotency-Key")
  );

  if (!key.success) {
    return res.status(400).json({
      status: "error",
      message: "Informe uma chave de idempotência válida no cabeçalho.",
    });
  }

  const payment = await createPixPayment(
    req.user!.id,
    req.params.orderId,
    key.data
  );

  return res.status(201).json({
    status: "success",
    message: "Tentativa de pagamento Pix processada.",
    data: payment,
  });
}

export async function getPayment(
  req: Request<{ id: string }>,
  res: Response
) {
  const payment = await getPaymentById(
    req.params.id,
    req.user!.id,
    req.user!.role
    );

  return res.status(200).json({
    status: "success",
    data: payment,
  });
}

export async function postPaymentSimulation(
  req: Request<{ id: string }>,
  res: Response
) {
  const payment = await simulatePayment(
    req.params.id,
    req.body.action
  );

  return res.status(200).json({
    status: "success",
    message: "Simulação realizada com sucesso.",
    data: payment,
  });
}