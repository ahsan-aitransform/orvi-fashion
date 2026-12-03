"use server";

import { and, count, eq, ne } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { addresses } from "@/db/schema";
import { addressSchema } from "@/lib/validation/checkout";
import { action, ActionError } from "@/server/safe-action";

const MAX_ADDRESSES = 10;

/** Create (no id) or update one of the signed-in user's addresses. */
export const saveAddress = action(
  { access: "customer", schema: addressSchema.extend({ id: z.uuid().optional() }) },
  async ({ id, ...a }, { user }) => {
    const userId = user!.id;
    await db.transaction(async (tx) => {
      const [{ n }] = await tx.select({ n: count() }).from(addresses).where(eq(addresses.userId, userId));
      const isDefault = a.isDefault || n === 0 || (n === 1 && !!id);
      const values = { ...a, isDefault };
      let savedId = id;
      if (id) {
        const [row] = await tx
          .update(addresses)
          .set({ ...values, updatedAt: new Date() })
          .where(and(eq(addresses.id, id), eq(addresses.userId, userId)))
          .returning({ id: addresses.id });
        if (!row) throw new ActionError("That address no longer exists.");
      } else {
        if (n >= MAX_ADDRESSES) throw new ActionError(`You can save up to ${MAX_ADDRESSES} addresses.`);
        [{ id: savedId }] = await tx
          .insert(addresses)
          .values({ ...values, userId })
          .returning({ id: addresses.id });
      }
      if (isDefault) {
        await tx
          .update(addresses)
          .set({ isDefault: false })
          .where(and(eq(addresses.userId, userId), ne(addresses.id, savedId!)));
      }
    });
    refresh();
  },
);

export const deleteAddress = action(
  { access: "customer", schema: z.object({ id: z.uuid() }) },
  async ({ id }, { user }) => {
    const userId = user!.id;
    await db.transaction(async (tx) => {
      const [gone] = await tx
        .delete(addresses)
        .where(and(eq(addresses.id, id), eq(addresses.userId, userId)))
        .returning({ isDefault: addresses.isDefault });
      if (gone?.isDefault) {
        // Promote the oldest remaining address.
        const [next] = await tx
          .select({ id: addresses.id })
          .from(addresses)
          .where(eq(addresses.userId, userId))
          .orderBy(addresses.createdAt)
          .limit(1);
        if (next) await tx.update(addresses).set({ isDefault: true }).where(eq(addresses.id, next.id));
      }
    });
    refresh();
  },
);

export const setDefaultAddress = action(
  { access: "customer", schema: z.object({ id: z.uuid() }) },
  async ({ id }, { user }) => {
    const userId = user!.id;
    await db.transaction(async (tx) => {
      const [row] = await tx
        .update(addresses)
        .set({ isDefault: true })
        .where(and(eq(addresses.id, id), eq(addresses.userId, userId)))
        .returning({ id: addresses.id });
      if (!row) throw new ActionError("That address no longer exists.");
      await tx
        .update(addresses)
        .set({ isDefault: false })
        .where(and(eq(addresses.userId, userId), ne(addresses.id, id)));
    });
    refresh();
  },
);
