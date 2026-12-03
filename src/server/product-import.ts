import "server-only";
import { z } from "zod";
import { parseCsv } from "@/lib/csv";
import { colorHex, GENDERS, imageUrl, productSchema, SLUG_RE, slugify } from "@/lib/validation/product";

/**
 * Product CSV: one row per variant (size + colour). Product columns are read from the first row of
 * each handle; later rows of the same handle may leave them blank. Lists use "|".
 */
export const CSV_COLUMNS = [
  "handle",
  "name",
  "brand",
  "category",
  "gender",
  "price",
  "compare_at_price",
  "description",
  "details",
  "images",
  "featured",
  "new",
  "active",
  "size",
  "color",
  "color_hex",
  "sku",
  "stock",
] as const;

type Column = (typeof CSV_COLUMNS)[number];
const REQUIRED: Column[] = ["handle", "size", "color", "stock"];

export const CSV_TEMPLATE_ROWS: string[][] = [
  [...CSV_COLUMNS],
  [
    "aurelia-leather-sneaker",
    "Aurelia Leather Sneaker",
    "Orvi",
    "sneakers",
    "women",
    "8990",
    "10990",
    "Soft full-grain leather sneaker with a cushioned insole.",
    "Full-grain leather upper|Cushioned insole|Rubber outsole",
    "/images/products/aurelia-leather-sneaker-1.svg|/images/products/aurelia-leather-sneaker-2.svg",
    "yes",
    "yes",
    "yes",
    "37",
    "White",
    "#F5F1EA",
    "",
    "10",
  ],
  ["aurelia-leather-sneaker", "", "", "", "", "", "", "", "", "", "", "", "", "38", "White", "#F5F1EA", "", "12"],
  ["aurelia-leather-sneaker", "", "", "", "", "", "", "", "", "", "", "", "", "38", "Black", "#1C1C1C", "", "6"],
  [
    "regent-penny-loafer",
    "Regent Penny Loafer",
    "Orvi",
    "loafers",
    "men",
    "12490",
    "",
    "Polished calf-leather loafer for office and occasions.",
    "Calf leather|Leather lining",
    "/images/products/regent-penny-loafer-1.svg",
    "no",
    "no",
    "yes",
    "42",
    "Brown",
    "#6B4226",
    "REGENT-BROWN-42",
    "4",
  ],
];

const yesNo = (fallback: boolean) =>
  z
    .string()
    .trim()
    .toLowerCase()
    .transform((v, ctx) => {
      if (v === "") return fallback;
      if (["yes", "y", "true", "1"].includes(v)) return true;
      if (["no", "n", "false", "0"].includes(v)) return false;
      ctx.addIssue({ code: "custom", message: "use yes or no" });
      return z.NEVER;
    });

const list = z.string().transform((v) =>
  v
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean),
);

const rowSchema = z.object({
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .refine((s) => SLUG_RE.test(s), "handle: lowercase letters, numbers and dashes, e.g. black-court-sneaker"),
  size: z.string().trim().min(1, "size is required").max(20),
  color: z.string().trim().min(1, "color is required").max(40),
  color_hex: colorHex,
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]*$/, "sku: letters, numbers and dashes only")
    .max(64),
  stock: z.coerce.number({ error: "stock must be a number" }).int("stock must be a whole number").min(0).max(100_000),
});

export type ImportPlanProduct = {
  handle: string;
  name: string;
  category: string | null;
  price: number;
  variants: number;
  stock: number;
  action: "create" | "update";
  data: z.output<typeof productSchema>;
};
export type ImportIssue = { row: number; message: string; warning?: boolean };

/** Header check + per-row validation + grouping. Pure: the action adds DB lookups (existing slugs, categories). */
export function parseProductCsv(text: string) {
  const issues: ImportIssue[] = [];
  const rows = parseCsv(text);
  if (rows.length < 2) return { groups: [], issues: [{ row: 1, message: "The file has no product rows." }] };

  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const missing = REQUIRED.filter((c) => !header.includes(c));
  if (missing.length) {
    return {
      groups: [],
      issues: [{ row: 1, message: `Missing column(s): ${missing.join(", ")}. Start from the template.` }],
    };
  }
  const unknown = header.filter((h) => h && !(CSV_COLUMNS as readonly string[]).includes(h));
  if (unknown.length)
    issues.push({ row: 1, message: `Ignored unknown column(s): ${unknown.join(", ")}`, warning: true });

  const get = (r: string[], c: Column) => {
    const i = header.indexOf(c);
    return i === -1 ? "" : (r[i] ?? "");
  };

  const groups = new Map<
    string,
    { firstRow: number; product: Record<Column, string>; variants: z.output<typeof rowSchema>[] }
  >();
  rows.slice(1).forEach((r, idx) => {
    const rowNo = idx + 2;
    const raw = Object.fromEntries(CSV_COLUMNS.map((c) => [c, get(r, c)])) as Record<Column, string>;
    const parsed = rowSchema.safeParse(raw);
    if (!parsed.success) {
      issues.push({ row: rowNo, message: parsed.error.issues.map((i) => i.message).join("; ") });
      return;
    }
    const g = groups.get(parsed.data.handle);
    if (!g) groups.set(parsed.data.handle, { firstRow: rowNo, product: raw, variants: [parsed.data] });
    else {
      // Product fields may be repeated on every row; the first non-empty value wins.
      for (const c of CSV_COLUMNS) if (!g.product[c] && raw[c]) g.product[c] = raw[c];
      g.variants.push(parsed.data);
    }
  });
  return { groups: [...groups.entries()].map(([handle, g]) => ({ handle, ...g })), issues };
}

/** Product-level fields for one handle; `existing` fills blanks when updating. */
export function productFromGroup(
  g: ReturnType<typeof parseProductCsv>["groups"][number],
  {
    categoryId,
    existing,
  }: {
    categoryId: string | null;
    existing: null | {
      id: string;
      name: string;
      brand: string;
      gender: (typeof GENDERS)[number];
      description: string;
      details: string[];
      price: number;
      compareAtPrice: number | null;
      isActive: boolean;
      featured: boolean;
      isNew: boolean;
      categoryId: string | null;
    };
  },
) {
  const p = g.product;
  const issues: string[] = [];
  const images = list.parse(p.images);
  for (const url of images) if (!imageUrl.safeParse(url).success) issues.push(`image not allowed: ${url}`);
  const gender = p.gender.trim().toLowerCase() || existing?.gender || "unisex";
  const flag = (c: Column, fb: boolean) => {
    const r = yesNo(fb).safeParse(p[c]);
    if (!r.success) issues.push(`${c}: use yes or no`);
    return r.success ? r.data : fb;
  };
  const data = {
    id: existing?.id,
    name: p.name.trim() || existing?.name || "",
    slug: g.handle,
    brand: p.brand.trim() || existing?.brand || "Orvi",
    categoryId: categoryId ?? existing?.categoryId ?? null,
    gender,
    description: p.description.trim() || existing?.description || "",
    details: p.details.trim() ? list.parse(p.details) : (existing?.details ?? []),
    price: p.price.trim() || (existing ? String(existing.price / 100) : ""),
    compareAtPrice:
      p.compare_at_price.trim() || (existing?.compareAtPrice ? String(existing.compareAtPrice / 100) : ""),
    isActive: flag("active", existing?.isActive ?? true),
    featured: flag("featured", existing?.featured ?? false),
    isNew: flag("new", existing?.isNew ?? false),
    images: images.map((url) => ({ url, alt: "" })),
    variants: g.variants.map((v) => ({
      size: v.size,
      color: v.color,
      colorHex: v.color_hex ?? "",
      sku: v.sku,
      stock: v.stock,
      isActive: true,
    })),
  };
  if (!data.name) issues.push("name is required for a new product");
  if (!data.price) issues.push("price is required for a new product");
  const parsed = productSchema.safeParse(data);
  if (!parsed.success) {
    for (const i of parsed.error.issues) {
      const where = i.path[0] === "variants" ? `variant ${Number(i.path[1]) + 1}` : String(i.path[0] ?? "");
      issues.push(`${where ? `${where}: ` : ""}${i.message}`);
    }
  }
  return { data: parsed.success ? parsed.data : null, issues: [...new Set(issues)] };
}

export const categoryKey = (s: string) => slugify(s);
