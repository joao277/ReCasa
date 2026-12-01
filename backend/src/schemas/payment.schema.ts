import { z } from "zod";

export const paymentIdSchema = z.object({
  id: z.uuid("O ID do pagamento deve ser um UUID válido."),
});

export const simulatePaymentSchema = z.object({
  action: z.enum(
    ["approve", "decline", "cancel", "expire"],
    {
      error: "Ação de pagamento inválida.",
    }
  ),
});

export const idempotencyKeySchema = z.string()
  .min(8, "A chave de idempotência é inválida.")
  .max(128, "A chave de idempotência é muito longa.")
  .regex(
    /^[a-zA-Z0-9_-]+$/,
    "A chave contém caracteres inválidos."
  );

export type SimulatePaymentDTO = z.infer<
  typeof simulatePaymentSchema
>;

export const orderIdParamSchema = z.object({
  orderId: z.string().uuid("ID do pedido inválido."),
});