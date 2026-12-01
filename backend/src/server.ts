import "dotenv/config";
import express from "express";
import cors from "cors";
import routes from "./routes/index.js";
import { errorMiddleware } from "./middlewares/error.middleware.js";
import cookieParser from "cookie-parser";

const app = express();

app.use(cors());
app.use(express.json());
app.use(cookieParser());

app.use("/api", routes);
app.use(errorMiddleware);

const PORT = 3000;

app.listen(PORT, () => {
  console.log(`ReCasa API rodando em http://localhost:${PORT}`);
});