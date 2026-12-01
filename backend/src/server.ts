import "dotenv/config";
import app from "./app.js";
import { config } from "./config/env.js";
import { startOrderExpirationJob } from "./jobs/order-expiration.job.js";

app.listen(config.PORT, () => {
  console.log(`ReCasa API rodando em http://localhost:${config.PORT}`);

  startOrderExpirationJob();
});
