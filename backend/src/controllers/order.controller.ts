import type { Request, Response } from "express";
import { createOrder as createOrderService, listUserOrders, getUserOrderById, cancelUserOrder } from "../services/order.service.js";
import { listOrdersQuerySchema } from "../schemas/order.schema.js";

export async function postOrder(
  req: Request,
  res: Response
) {
  const order = await createOrderService(
    req.user!.id,
    req.body
  );

  return res.status(201).json({
    status: "success",
    message: "Pedido criado e produtos reservados com sucesso.",
    data: order,
  });
}

export async function getOrders(
  req: Request,
  res: Response
) {
  const pagination = listOrdersQuerySchema.parse(req.query);

  const result = await listUserOrders(
    req.user!.id,
    pagination
  );

  return res.status(200).json({
    status: "success",
    data: result.orders,
    pagination: result.pagination,
  });
}

export async function getOrder(
  req: Request<{ id: string }>,
  res: Response
) {
  const order = await getUserOrderById(
    req.params.id,
    req.user!.id
  );

  return res.status(200).json({
    status: "success",
    data: order,
  });
}

export async function cancelOrder(
  req: Request<{ id: string }>,
  res: Response
) {
  const order = await cancelUserOrder(
    req.params.id,
    req.user!.id
  );

  return res.status(200).json({
    status: "success",
    message: "Pedido cancelado com sucesso.",
    data: order,
  });
}