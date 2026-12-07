"use server";

import { inArray, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { categories, productImages, products } from "@/db/schema";
import { productSchema } from "@/lib/validation/product";
import { action, ActionError } from "@/server/safe-action";
import { POS_MANAGED_MESSAGE, PRODUCTS_MANAGED_IN_POS } from "@/lib/catalog-source";

/** Product editing is switched off while E-Footwear owns the catalogue (see lib/catalog-source). */
function assertEditable() {
  if (PRODUCTS_MANAGED_IN_POS) throw new ActionError(POS_MANAGED_MESSAGE);
}
import { writeProduct } from "@/server/products";
import { deleteMedia, storeImage } from "@/server/media";
import {
  categoryKey,
  parseProductCsv,
  productFromGroup,
  type ImportIssue,
  type ImportPlanProduct,
} from "@/server/product-import";
import { CATALOG_TAG, productTag } from "@/server/queries/catalog";

/** Storefront caches are tagged; updateTag makes the change visible on the very next request. */
function invalidate(...slugs: (string | null | undefined)[]) {
  updateTag(CATALOG_TAG);
  for (const s of slugs) if (s) updateTag(productTag(s));
}

export const saveProduct = action({ access: "staff", schema: productSchema }, async (input, { user }) => {
  assertEditable();
  const saved = await db.transaction((tx) =>
    writeProduct(tx, input, { userId: user!.id, variants: "replace", note: "Product editor" }),
  );
  invalidate(saved.slug, saved.previousSlug);
  return { id: saved.id, slug: saved.slug, created: saved.created };
});

const ids = z.object({ ids: z.array(z.uuid()).min(1).max(500) });

/**
 * Deletes products with their images, variants and stock history. Past orders keep their own
 * snapshot (name, size, price), so order history is unaffected.
 */
export const deleteProducts = action({ access: "staff", schema: ids }, async ({ ids }) => {
  assertEditable();
  const gone = await db.transaction(async (tx) => {
    const imgs = await tx
      .select({ url: productImages.url })
      .from(productImages)
      .where(inArray(productImages.productId, ids));
    const rows = await tx.delete(products).where(inArray(products.id, ids)).returning({ slug: products.slug });
    await deleteMedia(
      tx,
      imgs.map((i) => i.url),
    );
    return rows;
  });
  invalidate(...gone.map((g) => g.slug));
  return { deleted: gone.length };
});

export const setProductsActive = action(
  { access: "staff", schema: ids.extend({ active: z.boolean() }) },
  async ({ ids, active }) => {
    assertEditable();
    const rows = await db
      .update(products)
      .set({ isActive: active, updatedAt: new Date() })
      .where(inArray(products.id, ids))
      .returning({ slug: products.slug });
    invalidate(...rows.map((r) => r.slug));
    return { updated: rows.length };
  },
);

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

/** Product photo → resized WebP stored in the database; returns its URL (/media/<id>) for the form. */
export const uploadProductImage = action(
  {
    access: "staff",
    schema: z.instanceof(FormData).transform((fd, ctx) => {
      const f = fd.get("file");
      if (!(f instanceof File) || f.size === 0) {
        ctx.addIssue({ code: "custom", message: "Choose an image to upload." });
        return z.NEVER;
      }
      if (f.type && !IMAGE_TYPES.includes(f.type)) {
        ctx.addIssue({ code: "custom", message: "Use a JPG, PNG, WEBP or AVIF image." });
        return z.NEVER;
      }
      if (f.size > 10 * 1024 * 1024) {
        ctx.addIssue({ code: "custom", message: "Images must be 10 MB or smaller." });
        return z.NEVER;
      }
      return f;
    }),
  },
  async (file, { user }) => {
    assertEditable();
    try {
      return await storeImage(Buffer.from(await file.arrayBuffer()), { filename: file.name, userId: user!.id });
    } catch (err) {
      console.error("[upload]", err);
      throw new ActionError("That file couldn’t be read as an image. Try a JPG or PNG.");
    }
  },
);

export type ImportResult = {
  committed: boolean;
  products: Omit<ImportPlanProduct, "data">[];
  newCategories: string[];
  issues: ImportIssue[];
};

const MAX_CSV_BYTES = 2 * 1024 * 1024;
const MAX_CSV_ROWS = 5000;

/**
 * CSV import. With commit=false it only validates and returns a preview; with commit=true (and no
 * errors) it writes everything in one transaction, so a bad file never half-imports.
 * Products are matched by handle (= product link); variants by size + colour. Missing categories
 * are created.
 */
export const importProductsCsv = action(
  {
    access: "staff",
    schema: z.instanceof(FormData).transform((fd, ctx) => {
      const f = fd.get("file");
      if (!(f instanceof File) || f.size === 0) {
        ctx.addIssue({ code: "custom", message: "Choose a CSV file." });
        return z.NEVER;
      }
      if (f.size > MAX_CSV_BYTES) {
        ctx.addIssue({ code: "custom", message: "The CSV must be 2 MB or smaller. Split it into several files." });
        return z.NEVER;
      }
      return { file: f, commit: fd.get("commit") === "true" };
    }),
  },
  async ({ file, commit }, { user }): Promise<ImportResult> => {
    assertEditable();
    const text = await file.text();
    const { groups, issues } = parseProductCsv(text);
    if (groups.reduce((n, g) => n + g.variants.length, 0) > MAX_CSV_ROWS) {
      throw new ActionError(`Import at most ${MAX_CSV_ROWS} rows at a time.`);
    }

    const handles = groups.map((g) => g.handle);
    const [existing, cats] = await Promise.all([
      handles.length ? db.select().from(products).where(inArray(products.slug, handles)) : [],
      db.select({ id: categories.id, name: categories.name, slug: categories.slug }).from(categories),
    ]);
    const existingBySlug = new Map(existing.map((p) => [p.slug, p]));
    const catByKey = new Map<string, string>();
    for (const c of cats) {
      catByKey.set(c.slug, c.id);
      catByKey.set(categoryKey(c.name), c.id);
    }

    const newCategories = new Map<string, string>(); // key → display name
    const plan: (ImportPlanProduct & { categoryName: string | null })[] = [];
    for (const g of groups) {
      const catText = g.product.category.trim();
      const key = catText ? categoryKey(catText) : "";
      const categoryId = key ? (catByKey.get(key) ?? null) : null;
      if (key && !categoryId) newCategories.set(key, catText);
      const { data, issues: rowIssues } = productFromGroup(g, {
        categoryId,
        existing: existingBySlug.get(g.handle) ?? null,
      });
      for (const m of rowIssues) issues.push({ row: g.firstRow, message: `${g.handle}: ${m}` });
      if (!data) continue;
      plan.push({
        handle: g.handle,
        name: data.name,
        category: catText || null,
        categoryName: key && !categoryId ? key : null,
        price: data.price * 100,
        variants: data.variants.length,
        stock: data.variants.reduce((n, v) => n + v.stock, 0),
        action: data.id ? "update" : "create",
        data,
      });
    }

    // SKUs repeated across different products in the same file.
    const skuOwner = new Map<string, string>();
    for (const p of plan) {
      for (const v of p.data.variants) {
        if (!v.sku) continue;
        const owner = skuOwner.get(v.sku);
        if (owner && owner !== p.handle)
          issues.push({ row: 0, message: `SKU ${v.sku} is used by both ${owner} and ${p.handle}.` });
        skuOwner.set(v.sku, p.handle);
      }
    }

    const errors = issues.filter((i) => !i.warning);
    const result: ImportResult = {
      committed: false,
      products: plan.map(({ data: _data, categoryName: _c, ...rest }) => rest),
      newCategories: [...newCategories.values()],
      issues: issues.sort((a, b) => a.row - b.row),
    };
    if (!commit || errors.length || plan.length === 0) return result;

    const slugs = await db.transaction(async (tx) => {
      if (newCategories.size) {
        const [{ max }] = await tx
          .select({ max: sql<number>`coalesce(max(${categories.sortOrder}), 0)::int` })
          .from(categories);
        const created = await tx
          .insert(categories)
          .values(
            [...newCategories.entries()].map(([slug, name], i) => ({
              slug,
              name: name.replace(/\b\w/g, (c) => c.toUpperCase()),
              sortOrder: max + 1 + i,
            })),
          )
          .onConflictDoNothing()
          .returning({ id: categories.id, slug: categories.slug });
        for (const c of created) catByKey.set(c.slug, c.id);
      }
      const written: string[] = [];
      for (const p of plan) {
        const data = p.categoryName ? { ...p.data, categoryId: catByKey.get(p.categoryName) ?? null } : p.data;
        const saved = await writeProduct(tx, data, {
          userId: user!.id,
          variants: "merge",
          note: `CSV import (${file.name})`,
        });
        written.push(saved.slug);
      }
      return written;
    });
    invalidate(...slugs);
    return { ...result, committed: true };
  },
);
