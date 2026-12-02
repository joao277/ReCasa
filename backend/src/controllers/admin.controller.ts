import type { Request, Response } from "express";
import { adminOrdersQuerySchema, adminPaymentsQuerySchema, adminProductsQuerySchema } from "../schemas/admin.schema.js";
import { listAdminOrders, getAdminOrderById, listAdminPayments, getAdminPaymentById, listAdminProducts } from "../services/admin.service.js";

export async function getAdminOrders(
  req: Request,
  res: Response,
) {
  const query = adminOrdersQuerySchema.parse(req.query);

  const result = await listAdminOrders(query);

  return res.status(200).json({
    status: "success",
    data: result.items,
    pagination: result.pagination,
  });
}

export async function getAdminOrder(
  req: Request<{ id: string }>,
  res: Response,
) {
  const order = await getAdminOrderById(req.params.id);

  return res.status(200).json({
    status: "success",
    data: order,
  });
}

export async function getAdminPayments(
  req: Request,
  res: Response,
) {
  const query = adminPaymentsQuerySchema.parse(req.query);

  const result = await listAdminPayments(query);

  return res.status(200).json({
    status: "success",
    data: result.items,
    pagination: result.pagination,
  });
}

export async function getAdminPayment(
  req: Request<{ id: string }>,
  res: Response,
) {
  const payment = await getAdminPaymentById(req.params.id);

  return res.status(200).json({
    status: "success",
    data: payment,
  });
}

export async function getAdminProducts(
  req: Request,
  res: Response,
) {
  const query = adminProductsQuerySchema.parse(req.query);

  const result = await listAdminProducts(query);

  return res.status(200).json({
    status: "success",
    data: result.items,
    pagination: result.pagination,
  });
}