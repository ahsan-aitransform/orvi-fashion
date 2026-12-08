import type { NextRequest } from "next/server";
import { AuthError } from "@/lib/auth/session";
import { toCsv } from "@/lib/csv";
import { csvResponse, exportOrdersCsvRows } from "@/server/export";

/** GET ?from=yyyy-mm-dd&to=yyyy-mm-dd&status=… → orders CSV (staff only). */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  try {
    const rows = await exportOrdersCsvRows({
      from: sp.get("from") ?? undefined,
      to: sp.get("to") ?? undefined,
      status: sp.get("status") ?? undefined,
    });
    const stamp = new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);
    return csvResponse(toCsv(rows), `orvi-orders-${stamp}.csv`);
  } catch (e) {
    if (e instanceof AuthError) return new Response("Forbidden", { status: 403 });
    throw e;
  }
}
