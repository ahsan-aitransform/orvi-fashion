"use server";

import { refresh, updateTag } from "next/cache";
import { db } from "@/db";
import { storeSettings } from "@/db/schema";
import { settingsSchema } from "@/lib/validation/settings";
import { SETTINGS_TAG } from "@/server/queries/catalog";
import { action } from "@/server/safe-action";

/** Saves the store settings (one row). Admins only. The shop picks them up at once. */
export const saveSettings = action({ access: "admin", schema: settingsSchema }, async (s) => {
  const values = {
    deliveryFee: s.deliveryFee * 100,
    freeDeliveryThreshold: s.freeDeliveryThreshold * 100,
    storeAddress: s.storeAddress,
    phone: s.phone || null,
    whatsapp: s.whatsapp || null,
    email: s.email || null,
    hours: s.hours || null,
    updatedAt: new Date(),
  };
  await db
    .insert(storeSettings)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: storeSettings.id, set: values });
  updateTag(SETTINGS_TAG);
  refresh();
});
