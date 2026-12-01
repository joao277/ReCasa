import type { Request, Response } from "express";
import { listProducts, createProduct,  getProductById, updateProductById, deleteProductById } from "../services/product.service.js";
import { listProductsQuerySchema } from "../schemas/product.schema.js";

export async function getProducts(req: Request, res: Response) {
  const query = listProductsQuerySchema.parse(req.query);

  const result = await listProducts(query);

  return res.status(200).json({
    status: "success",
    data: result.products,
    pagination: result.pagination,
  });
}

export async function postProduct(req: Request, res: Response) {
  const product = await createProduct(req.body);

  res.status(201).json(product);
}

export async function getProduct(
  req: Request<{ id: string }>,
  res: Response
) {
  const product = await getProductById(req.params.id);

  return res.status(200).json({
    status: "success",
    data: product,
  });
}

export async function patchProduct(
  req: Request<{ id: string }>,
  res: Response
) {
  const product = await updateProductById(
    req.params.id,
    req.body
  );

  return res.status(200).json({
    status: "success",
    message: "Produto atualizado com sucesso.",
    data: product,
  });
}

export async function removeProduct(
  req: Request<{ id: string }>,
  res: Response
) {
  await deleteProductById(req.params.id);

  return res.status(200).json({
    status: "success",
    message: "Produto excluído com sucesso.",
  });
}