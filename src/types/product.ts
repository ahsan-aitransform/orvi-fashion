export type Category = "sneakers" | "heels" | "boots" | "loafers" | "sandals" | "kids";
export type Gender = "women" | "men" | "kids" | "unisex";

export interface ProductColor {
  name: string;
  /** Product colourway swatch (catalogue data, not a UI theme colour). */
  hex: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: Category;
  gender: Gender;
  /** Price in PKR. */
  price: number;
  /** Original price in PKR when the item is on sale. */
  compareAtPrice?: number;
  colors: ProductColor[];
  sizes: number[];
  rating: number;
  reviewCount: number;
  isNew?: boolean;
  isBestSeller?: boolean;
  description: string;
  details: string[];
  images: string[];
}

export interface CartItem {
  /** Unique line id: product + size + colour. */
  lineId: string;
  productId: string;
  slug: string;
  name: string;
  image: string;
  price: number;
  size: number;
  color: string;
  quantity: number;
}
