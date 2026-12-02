import { createContext } from "react";
import type { Product } from "../types/product";

export type CartItem = Pick<
  Product,
  "id" | "name" | "description" | "price" | "condition" | "images" | "status"
>;

interface CartContextData {
  items: CartItem[];
  itemCount: number;
  total: number;
  addItem: (product: Product) => "added" | "exists" | "unavailable";
  removeItem: (productId: string) => void;
  clearCart: () => void;
  hasItem: (productId: string) => boolean;
}

export const CartContext = createContext<CartContextData | undefined>(undefined);