import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { addresses } from "@/db/schema";

/** The user's saved addresses, default first. */
export function listAddresses(userId: string) {
  return db
    .select({
      id: addresses.id,
      label: addresses.label,
      fullName: addresses.fullName,
      phone: addresses.phone,
      address: addresses.address,
      city: addresses.city,
      province: addresses.province,
      postalCode: addresses.postalCode,
      isDefault: addresses.isDefault,
    })
    .from(addresses)
    .where(eq(addresses.userId, userId))
    .orderBy(desc(addresses.isDefault), asc(addresses.createdAt));
}

export type SavedAddress = Awaited<ReturnType<typeof listAddresses>>[number];
