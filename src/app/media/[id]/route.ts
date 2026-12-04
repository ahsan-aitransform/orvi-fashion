import { eq } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";

/** Serves an uploaded photo from the database. Ids are random and never reused, so it caches forever. */
export async function GET(_req: Request, { params }: RouteContext<"/media/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [row] = await db
    .select({ data: media.data, contentType: media.contentType })
    .from(media)
    .where(eq(media.id, id));
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
