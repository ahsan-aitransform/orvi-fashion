import { toCsv } from "@/lib/csv";
import { assertRole, AuthError } from "@/lib/auth/session";
import { CSV_TEMPLATE_ROWS } from "@/server/product-import";

/** GET → products-template.csv (staff only): the header plus example rows for two products. */
export async function GET() {
  try {
    await assertRole("staff");
  } catch (e) {
    if (e instanceof AuthError) return new Response("Forbidden", { status: 403 });
    throw e;
  }
  return new Response(toCsv(CSV_TEMPLATE_ROWS), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="orvi-products-template.csv"',
      "Cache-Control": "no-store",
    },
  });
}
