import "server-only";
import { and, eq, inArray, ne, notInArray } from "drizzle-orm";
import type { z } from "zod";
import type { Tx } from "@/db";
import { inventoryLogs, productImages, products, productVariants } from "@/db/schema";
import { makeSku, slugify, type productSchema } from "@/lib/validation/product";
import { ActionError } from "@/server/safe-action";
import { deleteMedia } from "@/server/media";

export type ProductData = z.output<typeof productSchema>;

/**
 * Creates or updates a product with its images and variants, inside the caller's transaction.
 * - `variants: "replace"` (the edit form): variants missing from the input are deleted.
 * - `variants: "merge"` (CSV import): variants are matched by size + colour; others are left alone.
 * Stock changes are written to inventory_logs. Returns the product id and slug.
 */
export async function writeProduct(
  tx: Tx,
  p: ProductData,
  { userId, variants: mode, note }: { userId: string; variants: "replace" | "merge"; note: string },
) {
  const slug = p.slug || slugify(p.name);
  if (!slug) throw new ActionError("Please give the product a name with letters or numbers.");

  const [clash] = await tx
    .select({ id: products.id })
    .from(products)
    .where(p.id ? and(eq(products.slug, slug), ne(products.id, p.id)) : eq(products.slug, slug));
  if (clash) throw new ActionError(`Another product already uses the link “${slug}”. Choose a different one.`);

  const values = {
    name: p.name,
    slug,
    brand: p.brand,
    categoryId: p.categoryId,
    gender: p.gender,
    description: p.description,
    details: p.details,
    price: p.price * 100,
    compareAtPrice: p.compareAtPrice === null ? null : p.compareAtPrice * 100,
    isActive: p.isActive,
    featured: p.featured,
    isNew: p.isNew,
    updatedAt: new Date(),
  };

  let productId = p.id;
  let previousSlug: string | null = null;
  if (productId) {
    const [old] = await tx.select({ slug: products.slug }).from(products).where(eq(products.id, productId));
    if (!old) throw new ActionError("That product no longer exists.");
    previousSlug = old.slug;
    await tx.update(products).set(values).where(eq(products.id, productId));
  } else {
    [{ id: productId }] = await tx.insert(products).values(values).returning({ id: products.id });
  }
  const id = productId!;

  // Images: the list given is the full, ordered set (CSV import skips this when the column is empty).
  if (p.images.length || mode === "replace") {
    const before = await tx
      .delete(productImages)
      .where(eq(productImages.productId, id))
      .returning({ url: productImages.url });
    // Uploaded photos removed from the product are deleted from the database too.
    const keep = new Set(p.images.map((i) => i.url));
    await deleteMedia(
      tx,
      before.map((b) => b.url).filter((u) => !keep.has(u)),
    );
    if (p.images.length) {
      await tx
        .insert(productImages)
        .values(p.images.map((img, sortOrder) => ({ productId: id, url: img.url, alt: img.alt || p.name, sortOrder })));
    }
  }

  // Variants
  const existing = await tx
    .select({
      id: productVariants.id,
      size: productVariants.size,
      color: productVariants.color,
      stock: productVariants.stock,
    })
    .from(productVariants)
    .where(eq(productVariants.productId, id));
  const key = (size: string, color: string) => `${size.toLowerCase()}|${color.toLowerCase()}`;
  const byId = new Map(existing.map((v) => [v.id, v]));
  const byCombo = new Map(existing.map((v) => [key(v.size, v.color), v]));

  // Display order: colours in the order given, then sizes (numeric where possible).
  const colorOrder = [...new Set(p.variants.map((v) => v.color.toLowerCase()))];
  const matched = p.variants.map((v) => ({
    v,
    old: (v.id && byId.get(v.id)) || byCombo.get(key(v.size, v.color)),
  }));
  const keep = matched.flatMap((m) => (m.old ? [m.old.id] : []));

  if (mode === "replace") {
    await tx
      .delete(productVariants)
      .where(
        keep.length
          ? and(eq(productVariants.productId, id), notInArray(productVariants.id, keep))
          : eq(productVariants.productId, id),
      );
  }

  // SKUs must be unique across the catalogue.
  const skus = matched.map(({ v }) => v.sku || makeSku(slug, v.color, v.size));
  const taken = await tx
    .select({ sku: productVariants.sku, productId: productVariants.productId, id: productVariants.id })
    .from(productVariants)
    .where(inArray(productVariants.sku, skus));
  for (const [i, { old }] of matched.entries()) {
    const t = taken.find((x) => x.sku === skus[i]);
    if (t && t.id !== old?.id) throw new ActionError(`SKU ${skus[i]} is already used by another variant.`);
  }

  const logs: (typeof inventoryLogs.$inferInsert)[] = [];
  for (const [i, { v, old }] of matched.entries()) {
    const sortOrder = colorOrder.indexOf(v.color.toLowerCase()) * 100 + (Number.parseFloat(v.size) || i);
    const row = {
      size: v.size,
      color: v.color,
      colorHex: v.colorHex,
      sku: skus[i],
      stock: v.stock,
      isActive: v.isActive,
      sortOrder: Math.round(sortOrder),
      updatedAt: new Date(),
    };
    if (old) {
      await tx.update(productVariants).set(row).where(eq(productVariants.id, old.id));
      if (old.stock !== v.stock) {
        logs.push({
          variantId: old.id,
          change: v.stock - old.stock,
          stockAfter: v.stock,
          reason: "manual_adjustment",
          note,
          changedBy: userId,
        });
      }
    } else {
      const [created] = await tx
        .insert(productVariants)
        .values({ ...row, productId: id })
        .returning({ id: productVariants.id });
      logs.push({
        variantId: created.id,
        change: v.stock,
        stockAfter: v.stock,
        reason: "initial",
        note,
        changedBy: userId,
      });
    }
  }
  if (logs.length) await tx.insert(inventoryLogs).values(logs);

  return { id, slug, previousSlug, created: !p.id };
}
