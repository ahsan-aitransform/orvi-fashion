import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getProductsByIds } from "@/server/queries/catalog";

const ids = z.array(z.uuid()).max(100);

/** GET /api/products?ids=a,b,c → live products in that order (for the wishlist, which lives in the browser). */
export async function GET(request: NextRequest) {
  const parsed = ids.safeParse((request.nextUrl.searchParams.get("ids") ?? "").split(",").filter(Boolean));
  if (!parsed.success) return NextResponse.json({ error: "Invalid ids" }, { status: 400 });
  return NextResponse.json({ products: await getProductsByIds(parsed.data) });
}
