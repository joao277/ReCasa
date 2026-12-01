import express from "express";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";
import routes from "./routes/index.js";
import { errorMiddleware } from "./middlewares/error.middleware.js";
import { corsMiddleware } from "./middlewares/cors.middleware.js";
import { csrfProtection } from "./middlewares/csrf.middleware.js";
import openApiSpec from "./docs/openapi.js";

const app = express();

app.use(corsMiddleware);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec, { swaggerOptions: { withCredentials: true },}));
app.get("/api/docs.json", (_req, res) => { res.status(200).json(openApiSpec);});
app.use(csrfProtection);

app.use("/api", routes);

app.use(errorMiddleware);

export default app;