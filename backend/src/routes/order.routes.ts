import { Router } from "express";
import { postOrder, getOrders, getOrder, cancelOrder } from "../controllers/order.controller.js";
import { validateBody, validateParams } from "../middlewares/validate.middleware.js";
import { createOrderSchema, orderIdSchema } from "../schemas/order.schema.js";
import { authenticate } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(authenticate);

router.post("/", validateBody(createOrderSchema), postOrder);
router.get("/", getOrders);
router.get("/:id", validateParams(orderIdSchema), getOrder);
router.patch("/:id/cancel", validateParams(orderIdSchema), cancelOrder);

export default router;