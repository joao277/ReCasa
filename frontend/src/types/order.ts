import type { ProductCondition, ProductImage } from "./product";

export type OrderStatus = "PENDING" | "PAID" | "CANCELLED" | "EXPIRED";

export type PaymentStatus =
  | "PENDING"
  | "PROCESSING"
  | "APPROVED"
  | "DECLINED"
  | "CANCELLED"
  | "EXPIRED"
  | "FAILED";

export interface OrderProduct {
  id: string;
  name: string;
  condition: ProductCondition;
  images: ProductImage[];
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  unitPrice: string;
  createdAt: string;
  product: OrderProduct;
}

export interface OrderPaymentEvent {
  id: string;
  type: string;
  description: string;
  metadata?: unknown;
  createdAt: string;
}

export interface OrderPayment {
  id: string;
  orderId?: string;
  amount: string;
  method: "PIX";
  status: PaymentStatus;
  idempotencyKey?: string;
  gatewayId?: string | null;
  gatewayStatus?: string | null;
  pixCode: string | null;
  pixExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  events: OrderPaymentEvent[];
}

export interface Order {
  id: string;
  userId: string;
  total: string;
  status: OrderStatus;
  expiresAt: string;
  items: OrderItem[];
  payments: OrderPayment[];
  createdAt: string;
  updatedAt: string;
}