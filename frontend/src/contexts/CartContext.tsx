import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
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

const CartContext = createContext<CartContextData | undefined>(undefined);

const CART_STORAGE_KEY = "recasa-cart";

interface CartProviderProps {
  children: ReactNode;
}

function loadCart(): CartItem[] {
  try {
    const storedCart = localStorage.getItem(CART_STORAGE_KEY);

    if (!storedCart) return [];

    const parsedCart: unknown = JSON.parse(storedCart);

    if (!Array.isArray(parsedCart)) return [];

    return parsedCart.filter(
      (item): item is CartItem =>
        typeof item === "object" &&
        item !== null &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.price === "string"
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }: CartProviderProps) {
  const [items, setItems] = useState<CartItem[]>(loadCart);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  function addItem(product: Product) {
    if (product.status !== "AVAILABLE") {
      return "unavailable" as const;
    }

    if (items.some((item) => item.id === product.id)) {
      return "exists" as const;
    }

    const cartItem: CartItem = {
      id: product.id,
      name: product.name,
      description: product.description,
      price: product.price,
      condition: product.condition,
      images: product.images,
      status: product.status,
    };

    setItems((currentItems) => [...currentItems, cartItem]);

    return "added" as const;
  }

  function removeItem(productId: string) {
    setItems((currentItems) =>
      currentItems.filter((item) => item.id !== productId)
    );
  }

  function clearCart() {
    setItems([]);
  }

  function hasItem(productId: string) {
    return items.some((item) => item.id === productId);
  }

  const total = items.reduce(
    (sum, item) => sum + Number(item.price),
    0
  );

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount: items.length,
        total,
        addItem,
        removeItem,
        clearCart,
        hasItem,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart deve ser utilizado dentro de CartProvider.");
  }

  return context;
}
