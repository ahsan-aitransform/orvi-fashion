import { z } from "zod";
import { IMAGE_URL_HINT, isAllowedImageUrl } from "@/lib/images";

export const GENDERS = ["women", "men", "kids", "unisex"] as const;
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

/** SKU from slug, colour and size: "aurelia-sneaker", "Black", "40" → "AURELIA-SNEAKER-BLACK-40". */
export const makeSku = (slug: string, color: string, size: string) =>
  [slug, color, size]
    .map((p) => slugify(p).toUpperCase())
    .filter(Boolean)
    .join("-")
    .slice(0, 64);

const rupees = (label: string) =>
  z.coerce
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be whole rupees.`)
    .min(0, `${label} can’t be negative.`)
    .max(10_000_000, `${label} is too large.`);

export const imageUrl = z.string().trim().min(1).max(2048).refine(isAllowedImageUrl, IMAGE_URL_HINT);
export const colorHex = z
  .string()
  .trim()
  .regex(/^(#[0-9a-fA-F]{6})?$/, "Colour code looks like #1F2A44.")
  .transform((v) => v || null);

export const variantSchema = z.object({
  id: z.uuid().optional(),
  size: z.string().trim().min(1, "Size is required.").max(20),
  color: z.string().trim().min(1, "Colour is required.").max(40),
  colorHex,
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .max(64)
    .regex(/^[A-Z0-9-]*$/, "SKU: letters, numbers and dashes only."),
  stock: z.coerce.number().int("Stock must be a whole number.").min(0, "Stock can’t be negative.").max(100_000),
  isActive: z.boolean().default(true),
});

/** Admin product form (prices in whole rupees; stored as paisa). */
export const productSchema = z
  .object({
    id: z.uuid().optional(),
    name: z.string().trim().min(2, "Name is required.").max(120),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .max(80)
      .refine((s) => s === "" || SLUG_RE.test(s), "Lowercase letters, numbers and dashes only."),
    brand: z.string().trim().min(1, "Brand is required.").max(60),
    categoryId: z.uuid().nullable(),
    gender: z.enum(GENDERS),
    description: z.string().trim().max(4000),
    details: z.array(z.string().trim().min(1).max(200)).max(12),
    price: rupees("Price"),
    compareAtPrice: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? null : v),
      rupees("Compare-at price").nullable(),
    ),
    isActive: z.boolean(),
    featured: z.boolean(),
    isNew: z.boolean(),
    images: z.array(z.object({ url: imageUrl, alt: z.string().trim().max(160).default("") })).max(10),
    variants: z.array(variantSchema).min(1, "Add at least one size / colour.").max(200),
  })
  .superRefine((p, ctx) => {
    if (p.compareAtPrice !== null && p.compareAtPrice <= p.price) {
      ctx.addIssue({
        code: "custom",
        path: ["compareAtPrice"],
        message: "Must be higher than the price (it’s the “was” price).",
      });
    }
    const combos = new Set<string>();
    const skus = new Set<string>();
    p.variants.forEach((v, i) => {
      const combo = `${v.size.toLowerCase()}|${v.color.toLowerCase()}`;
      if (combos.has(combo))
        ctx.addIssue({
          code: "custom",
          path: ["variants", i, "size"],
          message: "This size and colour is listed twice.",
        });
      combos.add(combo);
      if (v.sku) {
        if (skus.has(v.sku)) ctx.addIssue({ code: "custom", path: ["variants", i, "sku"], message: "Duplicate SKU." });
        skus.add(v.sku);
      }
    });
  });

export type ProductInput = z.input<typeof productSchema>;
