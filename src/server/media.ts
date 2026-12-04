import "server-only";
import sharp from "sharp";
import { inArray } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { media } from "@/db/schema";

const MAX_SIDE = 1600;
const MEDIA_URL = /^\/media\/([0-9a-f-]{36})$/i;

/**
 * Resizes an uploaded photo (max 1600 px, EXIF rotation applied, metadata stripped) and stores it
 * in the `media` table as WebP. Returns the URL to save with the product: /media/<id>.
 * Throws for files that aren't images (sharp decodes the real bytes; the browser's type is ignored).
 */
export async function storeImage(input: Buffer, { filename, userId }: { filename: string; userId: string }) {
  const { data, info } = await sharp(input, { limitInputPixels: 50_000_000, failOn: "error" })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  const [row] = await db
    .insert(media)
    .values({
      data,
      contentType: "image/webp",
      size: data.length,
      width: info.width,
      height: info.height,
      filename: filename.slice(0, 200),
      uploadedBy: userId,
    })
    .returning({ id: media.id });
  return { url: `/media/${row.id}`, size: data.length, width: info.width, height: info.height };
}

/** Media ids referenced by a list of image URLs (other URLs are ignored). */
export const mediaIds = (urls: string[]) => urls.flatMap((u) => MEDIA_URL.exec(u)?.[1] ?? []);

/** Deletes stored photos that a product no longer uses. */
export async function deleteMedia(exec: typeof db | Tx, urls: string[]) {
  const ids = mediaIds(urls);
  if (ids.length) await exec.delete(media).where(inArray(media.id, ids));
}
