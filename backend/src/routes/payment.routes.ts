import { Router } from "express";
import { getPayment, postPaymentSimulation, postPixPayment } from "../controllers/payment.controller.js";
import { authenticate, authorize } from "../middlewares/auth.middleware.js";
import { validateBody, validateParams } from "../middlewares/validate.middleware.js";
import { orderIdParamSchema, paymentIdSchema, simulatePaymentSchema } from "../schemas/payment.schema.js";

const router = Router();

router.use(authenticate);

router.post("/orders/:orderId/pix", validateParams(orderIdParamSchema), postPixPayment);
router.get("/:id", validateParams(paymentIdSchema), getPayment);
router.post("/:id/simulate", authorize("ADMIN"), validateParams(paymentIdSchema), validateBody(simulatePaymentSchema), postPaymentSimulation);

export default router;