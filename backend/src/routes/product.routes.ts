import { Router } from "express";
import { getProducts, postProduct, getProduct, patchProduct, removeProduct } from "../controllers/product.controller.js";
import { validateBody, validateParams } from "../middlewares/validate.middleware.js";
import { createProductSchema, productIdSchema, updateProductSchema } from "../schemas/product.schema.js";
import { authenticate, authorize } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/", getProducts);
router.get("/:id", validateParams(productIdSchema), getProduct);
router.post("/", authenticate, authorize("ADMIN"), validateBody(createProductSchema), postProduct);
router.patch("/:id", authenticate, authorize("ADMIN"), validateParams(productIdSchema), validateBody(updateProductSchema), patchProduct);
router.delete("/:id", authenticate, authorize("ADMIN"), validateParams(productIdSchema), removeProduct);

export default router;