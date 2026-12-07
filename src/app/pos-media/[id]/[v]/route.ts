import { readFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { productImageFiles } from "@/db/schema";

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

const notFound = () => new Response("Not found", { status: 404 });

/**
 * Serves an E-Footwear product photo. E-Footwear keeps the files in its storage folder
 * (POS_FILE_ROOT) and only the path in the database; the website finds the path through the
 * company-locked view, so only this company's photos can be served. `v` is a hash of the path:
 * a replaced photo gets a new URL, so each URL can be cached forever.
 */
export async function GET(_req: Request, { params }: RouteContext<"/pos-media/[id]/[v]">) {
  const { id, v } = await params;
  const root = process.env.POS_FILE_ROOT;
  if (!root || !/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f]{1,32}$/.test(v)) return notFound();

  const [row] = await db.select().from(productImageFiles).where(eq(productImageFiles.id, id));
  if (!row || row.version !== v) return notFound();

  // Same rules as E-Footwear's LocalFolderFileStorage: a relative key that stays inside the root.
  const key = row.storageKey;
  if (
    !key ||
    key.includes("\\") ||
    key.includes(":") ||
    key.startsWith("/") ||
    key.split("/").some((s) => s === "" || s === "." || s === "..")
  ) {
    return notFound();
  }
  const base = path.resolve(root);
  const file = path.resolve(base, ...key.split("/"));
  if (!file.startsWith(base + path.sep)) return notFound();
  const type = TYPES[path.extname(file).toLowerCase()];
  if (!type) return notFound();

  try {
    const data = await readFile(file);
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return notFound();
  }
}
