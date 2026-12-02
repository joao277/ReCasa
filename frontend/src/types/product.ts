export type ProductCondition = "EXCELLENT" | "GOOD" | "FAIR";

export interface ProductImage {
  id: string;
  url: string;
  isMain: boolean;
  position: number;
  productId: string;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: string;
  condition: ProductCondition;
  status: "AVAILABLE" | "RESERVED" | "SOLD";
  images: ProductImage[];
  createdAt: string;
  updatedAt: string;
}
