/** Storefront view models, built from the database in src/server/queries/catalog.ts. */

export type Gender = "women" | "men" | "kids" | "unisex";
/** Category slug, e.g. "sneakers". */
export type Category = string;

export interface ProductColor {
  name: string;
  /** Product colourway swatch (catalogue data, not a UI theme colour). */
  hex: string;
}

export interface StoreStock {
  /** E-Footwear store name, e.g. "Lahore Store". */
  name: string;
  stock: number;
}

export interface ProductVariantView {
  id: string;
  size: string;
  color: string;
  /** Pairs one order can get (the best single store). */
  stock: number;
  /** Paisa: this size's price. */
  price: number;
  /** Stores that have this size, main store first. */
  stores: StoreStock[];
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: Category;
  categoryName: string;
  gender: Gender;
  /** Paisa (Rs 1 = 100). */
  price: number;
  /** Paisa. Original price when the item is on sale. */
  compareAtPrice?: number;
  colors: ProductColor[];
  /** Sizes in display order, e.g. ["40", "41"]. */
  sizes: string[];
  /** Average approved-review rating, 0–5 (0 when there are no reviews). */
  rating: number;
  reviewCount: number;
  isNew?: boolean;
  isBestSeller?: boolean;
  description: string;
  details: string[];
  images: string[];
  /** Active variants with current stock. */
  variants: ProductVariantView[];
  /** Stores that have any size of it in stock, main store first. */
  stores: string[];
}

export interface CartItem {
  /** Same as variantId: one line per size × colour. */
  lineId: string;
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  image: string;
  /** Paisa, as last seen; checkout always re-prices on the server. */
  price: number;
  size: string;
  color: string;
  quantity: number;
}
