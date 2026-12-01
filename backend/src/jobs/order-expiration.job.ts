
import { expirePendingOrders } from "../services/order-expiration.service.js";

const EXPIRATION_INTERVAL_MS = 60 * 1000;

let isRunning = false;

async function runExpirationJob() {
  if (isRunning) {
    return;
  }

  isRunning = true;

  try {
    const result = await expirePendingOrders();

    if (
      result.expiredOrders > 0 ||
      result.expiredPayments > 0 ||
      result.failedOrders > 0 ||
      result.failedPayments > 0
    ) {
      console.log(
        "[Order Expiration]",
        result,
      );
    }
  } catch (error) {
    console.error(
      "[Order Expiration] Erro ao processar expirações:",
      error,
    );
  } finally {
    isRunning = false;
  }
}

export function startOrderExpirationJob() {
  void runExpirationJob();

  const interval = setInterval(
    () => void runExpirationJob(),
    EXPIRATION_INTERVAL_MS,
  );

  interval.unref();

  return interval;
}
