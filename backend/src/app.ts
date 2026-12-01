import express from "express";
import cookieParser from "cookie-parser";
import routes from "./routes/index.js";
import { errorMiddleware } from "./middlewares/error.middleware.js";
import { corsMiddleware } from "./middlewares/cors.middleware.js";
import { csrfProtection } from "./middlewares/csrf.middleware.js";

const app = express();

app.use(corsMiddleware);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(csrfProtection)

app.use("/api", routes);

app.use(errorMiddleware);

export default app;
