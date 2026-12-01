import { Router } from "express";
import { register, login, getMe, logout } from "../controllers/auth.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import { registerSchema, loginSchema } from "../schemas/auth.schema.js";
import { loginRateLimit, registerRateLimit } from "../middlewares/rate-limit.middleware.js";


const router = Router();
router.post("/register", registerRateLimit, validateBody(registerSchema), register);
router.post("/login", loginRateLimit, validateBody(loginSchema), login);
router.get("/me", authenticate, getMe);
router.post("/logout", logout);

export default router;