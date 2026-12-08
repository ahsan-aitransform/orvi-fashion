import { AuthError } from "@/lib/auth/session";
import { toCsv } from "@/lib/csv";
import { csvResponse, exportCustomersCsvRows } from "@/server/export";

/** GET → customers CSV (staff only). */
export async function GET() {
  try {
    const rows = await exportCustomersCsvRows();
    const stamp = new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);
    return csvResponse(toCsv(rows), `orvi-customers-${stamp}.csv`);
  } catch (e) {
    if (e instanceof AuthError) return new Response("Forbidden", { status: 403 });
    throw e;
  }
}
