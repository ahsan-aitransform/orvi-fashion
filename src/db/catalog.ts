/**
 * E-Footwear's catalogue as the website sees it: read-only VIEWS in the `web` schema
 * (created by src/db/pos/setup.sql), declared like tables so the relational queries (`db.query.*`,
 * `with: { variants }`) work. Products are managed in E-Footwear; never insert/update these.
 *
 * Not part of drizzle-kit's schema (see drizzle.config.ts): migrations must not create tables here.
 */
import { sql } from "drizzle-orm";
import { boolean, integer, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { web } from "./tables";

const ts = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();

// Defaults below only keep the (disabled) product-editing code type-checking; the views can't be written.

/** master.categories with products (slug from the name). */
export const categories = web.table("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  description: text("description"),
  image: text("image"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
});

/** catalog.products: price = cheapest size (paisa), featured = best sellers, new = added in the last 30 days. */
export const products = web.table("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  description: text("description").notNull().default(""),
  details: text("details")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  /** Paisa. */
  price: integer("price").notNull(),
  /** Paisa (not set by E-Footwear yet). */
  compareAtPrice: integer("compare_at_price"),
  categoryId: uuid("category_id"),
  gender: text("gender", { enum: ["women", "men", "kids", "unisex"] })
    .notNull()
    .default("unisex"),
  brand: text("brand").notNull().default("Orvi"),
  isActive: boolean("is_active").notNull().default(true),
  featured: boolean("featured").notNull().default(false),
  isNew: boolean("is_new").notNull().default(false),
  ratingX10: integer("rating_x10").notNull().default(0),
  reviewCount: integer("review_count").notNull().default(0),
  soldCount: integer("sold_count").notNull().default(0),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
  /** E-Footwear article code, e.g. ART-1001. */
  code: text("code").notNull().default(""),
});

/** catalog.product_images, served by /pos-media/<id>/<version>. */
export const productImages = web.table("product_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").notNull(),
  url: text("url").notNull(),
  alt: text("alt"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: ts("created_at"),
});

/** catalog.variants (sku = barcode). Stock is per store minus pairs held for online orders. */
export const productVariants = web.table("product_variants", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").notNull(),
  size: text("size").notNull(),
  color: text("color").notNull(),
  colorHex: text("color_hex"),
  sku: text("sku").notNull(),
  /** Pairs one online order line can get: the best single store's available stock. */
  stock: integer("stock").notNull().default(0),
  /** All active stores together. */
  stockTotal: integer("stock_total").notNull().default(0),
  lowStockThreshold: integer("low_stock_threshold").notNull().default(3),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  /** Paisa: this size's own price in E-Footwear. */
  price: integer("price").notNull().default(0),
  createdAt: ts("created_at"),
  updatedAt: ts("updated_at"),
});

/** Available pairs of each size in each active E-Footwear store. */
export const variantStoreStock = web.table("variant_store_stock", {
  variantId: uuid("variant_id").notNull(),
  storeId: uuid("store_id").notNull(),
  storeCode: text("store_code").notNull(),
  storeName: text("store_name").notNull(),
  /** The main store (first choice for online orders). */
  isPrimary: boolean("is_primary").notNull(),
  /** Can be sold online: on hand minus held. */
  stock: integer("stock").notNull(),
  /** On the shelf in E-Footwear. */
  onHand: integer("on_hand").notNull(),
  /** Held for confirmed online orders (integ.stock_reservations). */
  held: integer("held").notNull(),
});

/** Where each photo's file is (for the /pos-media route only). */
export const productImageFiles = web.table("product_image_files", {
  id: uuid("id").primaryKey().defaultRandom(),
  storageKey: text("storage_key").notNull(),
  version: text("version").notNull(),
});
