
import { z } from "zod";
import { config } from "../config/env.js";

const gatewayStatusSchema = z.enum([
  "pending",
  "approved",
  "declined",
  "failed",
]);

const gatewayPaymentSchema = z
  .object({
    id: z.string().min(1),
    status: gatewayStatusSchema,
    pix_code: z.string().min(1).optional(),
    amount: z.number().finite().positive().optional(),
    environment: z.string().optional(),
    simulated: z.boolean().optional(),
  })
  .refine(
    (payment) =>
      payment.status !== "pending" ||
      Boolean(payment.pix_code),
    {
      message: "Pagamento pendente precisa conter um código Pix.",
      path: ["pix_code"],
    }
  );

const gatewayActionSchema = z.object({
  id: z.string().min(1),
  status: z.enum([
    "approved",
    "declined",
    "cancelled",
    "expired",
  ]),
  environment: z.string().optional(),
  simulated: z.boolean().optional(),
});

export type GatewayPayment = z.infer<
  typeof gatewayPaymentSchema
>;

export type GatewayActionResponse = z.infer<
  typeof gatewayActionSchema
>;

export type GatewayAction =
  | "approve"
  | "decline"
  | "cancel"
  | "expire";

export class GatewayRequestError extends Error {
  constructor(
    message: string,
    public readonly outcome: "NOT_SENT" | "REJECTED" | "UNKNOWN",
    public readonly httpStatus?: number
  ) {
    super(message);
    this.name = "GatewayRequestError";
  }
}

async function gatewayRequest<T>(
  path: string,
  options: RequestInit,
  schema: z.ZodType<T>
): Promise<T> {
  if (!config.JUNTOS_SEFAZ_TOKEN) {
    throw new GatewayRequestError(
      "Gateway de pagamento não configurado.",
      "NOT_SENT"
    );
  }

  let response: Response;

  try {
    response = await fetch(
      `${config.JUNTOS_SEFAZ_BASE_URL}${path}`,
      {
        ...options,
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: `Bearer ${config.JUNTOS_SEFAZ_TOKEN}`,
          Accept: "application/json",
          "Content-Type": "application/json",
          ...options.headers,
        },
      }
    );
  } catch {
    throw new GatewayRequestError(
      "Não foi possível confirmar a comunicação com o gateway.",
      "UNKNOWN"
    );
  }

  if (!response.ok) {
    const definitelyRejected = [
      400,
      401,
      403,
      404,
      422,
    ].includes(response.status);

    throw new GatewayRequestError(
      `Gateway retornou HTTP ${response.status}.`,
      definitelyRejected ? "REJECTED" : "UNKNOWN",
      response.status
    );
  }

  let body: unknown;

  try {
    body = await response.json();
  } catch {
    throw new GatewayRequestError(
      "O gateway retornou uma resposta inválida.",
      "UNKNOWN",
      response.status
    );
  }

  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    throw new GatewayRequestError(
      "O gateway retornou dados fora do formato esperado.",
      "UNKNOWN",
      response.status
    );
  }

  return parsed.data;
}

export async function createGatewayPix(
  amount: number,
  reference: string
): Promise<GatewayPayment> {
  return gatewayRequest(
    "/pix",
    {
      method: "POST",
      body: JSON.stringify({
        amount,
        currency: "BRL",
        reference,
        method: "pix",
      }),
    },
    gatewayPaymentSchema
  );
}

export async function simulateGatewayAction(
  gatewayId: string,
  action: GatewayAction
): Promise<GatewayActionResponse> {
  return gatewayRequest(
    `/pix/${encodeURIComponent(gatewayId)}/${action}`,
    {
      method: "POST",
      body: JSON.stringify({
        reason: "Simulação administrativa do ReCasa",
      }),
    },
    gatewayActionSchema
  );
}
