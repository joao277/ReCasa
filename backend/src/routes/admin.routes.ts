
import { Router } from "express";
import { getAdminOrders, getAdminOrder, getAdminPayments, getAdminPayment, getAdminProducts } from "../controllers/admin.controller.js";
import { authenticate, authorize } from "../middlewares/auth.middleware.js";
import { validateParams } from "../middlewares/validate.middleware.js";
import { orderIdSchema } from "../schemas/order.schema.js";
import { paymentIdSchema } from "../schemas/payment.schema.js";

const router = Router();

router.use(authenticate, authorize("ADMIN"));

router.get("/orders", getAdminOrders);
router.get("/orders/:id", validateParams(orderIdSchema), getAdminOrder);
router.get("/payments", getAdminPayments);
router.get("/payments/:id", validateParams(paymentIdSchema), getAdminPayment);
router.get("/products", getAdminProducts);

export default router;