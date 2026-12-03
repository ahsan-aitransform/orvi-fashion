import { NextResponse, type NextRequest } from "next/server";
import { quickSearch } from "@/server/queries/catalog";

/** GET /api/search?q=… → up to 6 matching products for the search dialog. */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ results: [] });
  return NextResponse.json({ results: await quickSearch(q.toLowerCase()) });
}
