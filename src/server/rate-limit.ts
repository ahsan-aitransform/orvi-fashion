import "server-only";
import { headers } from "next/headers";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

/**
 * Fixed-window rate limiter on the `rate_limits` table (shared by every server instance, unlike
 * an in-memory counter). Keys are prefixed "orvi:" so they never collide with Better Auth's rows.
 */
export async function rateLimit(name: string, id: string, { limit, windowSec }: { limit: number; windowSec: number }) {
  const key = `orvi:${name}:${id}`;
  const now = Date.now();
  const windowStart = now - windowSec * 1000;
  const [row] = await db
    .insert(rateLimits)
    .values({ id: crypto.randomUUID(), key, count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        // A new window starts when the stored one is older than windowSec.
        count: sql`case when ${rateLimits.lastRequest} < ${windowStart} then 1 else ${rateLimits.count} + 1 end`,
        lastRequest: sql`case when ${rateLimits.lastRequest} < ${windowStart} then ${now} else ${rateLimits.lastRequest} end`,
      },
    })
    .returning({ count: rateLimits.count, lastRequest: rateLimits.lastRequest });
  const ok = row.count <= limit;
  const retryAfterSec = ok ? 0 : Math.max(1, Math.ceil((row.lastRequest + windowSec * 1000 - now) / 1000));
  return { ok, retryAfterSec };
}

/** Best-effort client IP (Vercel sets x-forwarded-for; the first entry is the client). */
export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}
