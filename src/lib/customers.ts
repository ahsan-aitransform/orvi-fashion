/** Customer tags staff can pick from (any other short tag is allowed too). */
export const CUSTOMER_TAGS = ["VIP", "Repeat", "Wholesale", "Fake orders", "Blocked"] as const;

/** Tags that mean "don't send COD to this number without calling first". */
export const WARNING_TAGS = ["Fake orders", "Blocked"];

export const MAX_TAGS = 8;

export type CustomerHistory = { delivered: number; cancelled: number; returned: number; tags: string[] };

export type CustomerRisk = { level: "high" | "watch"; reason: string } | null;

/**
 * COD risk from the customer's past orders. "returned" orders are mostly parcels refused at the door, so
 * one is enough to watch; a warning tag (set by staff) is always high.
 */
export function customerRisk(h: CustomerHistory): CustomerRisk {
  const tagged = h.tags.filter((t) => WARNING_TAGS.includes(t));
  if (tagged.length) return { level: "high", reason: `Tagged “${tagged.join("”, “")}” by staff` };
  const parts: string[] = [];
  if (h.returned) parts.push(`${h.returned} returned/refused`);
  if (h.cancelled) parts.push(`${h.cancelled} cancelled`);
  const bad = h.returned + h.cancelled;
  if (h.returned >= 2 || (bad >= 2 && bad > h.delivered))
    return { level: "high", reason: `${parts.join(", ")}, ${h.delivered} delivered` };
  if (h.returned >= 1 || h.cancelled >= 2)
    return { level: "watch", reason: `${parts.join(", ")}, ${h.delivered} delivered` };
  return null;
}

export function cleanTags(tags: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const t = raw.trim().replace(/\s+/g, " ").slice(0, 24);
    const key = t.toLowerCase();
    if (!t || seen.has(key)) continue;
    seen.add(key);
    out.push(CUSTOMER_TAGS.find((c) => c.toLowerCase() === key) ?? t);
  }
  return out.slice(0, MAX_TAGS);
}
