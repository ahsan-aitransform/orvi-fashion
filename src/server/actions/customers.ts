"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { customerNotes, customers } from "@/db/schema";
import { isAdmin } from "@/lib/auth/roles";
import { cleanTags, MAX_TAGS } from "@/lib/customers";
import { action, ActionError } from "@/server/safe-action";

/** Replaces the customer's tags (VIP, Fake orders, Blocked…). */
export const setCustomerTags = action(
  {
    access: "staff",
    schema: z.object({ customerId: z.uuid(), tags: z.array(z.string().max(40)).max(MAX_TAGS * 2) }),
  },
  async ({ customerId, tags }) => {
    const clean = cleanTags(tags);
    const [row] = await db
      .update(customers)
      .set({ tags: clean, updatedAt: new Date() })
      .where(eq(customers.id, customerId))
      .returning({ id: customers.id });
    if (!row) throw new ActionError("That customer no longer exists.");
    refresh();
    return clean;
  },
);

/** Adds a dated note (who wrote it is kept), e.g. "Asked to deliver after 6pm". */
export const addCustomerNote = action(
  {
    access: "staff",
    schema: z.object({ customerId: z.uuid(), note: z.string().trim().min(1, "Write a note first.").max(1000) }),
  },
  async ({ customerId, note }, { user }) => {
    const exists = await db.query.customers.findFirst({ where: eq(customers.id, customerId), columns: { id: true } });
    if (!exists) throw new ActionError("That customer no longer exists.");
    await db.insert(customerNotes).values({ customerId, note, authorId: user!.id });
    refresh();
  },
);

/** Deletes a note: the author can delete their own, admins any. */
export const deleteCustomerNote = action(
  { access: "staff", schema: z.object({ noteId: z.uuid() }) },
  async ({ noteId }, { user }) => {
    const where = isAdmin(user!.role)
      ? eq(customerNotes.id, noteId)
      : and(eq(customerNotes.id, noteId), eq(customerNotes.authorId, user!.id));
    const [row] = await db.delete(customerNotes).where(where).returning({ id: customerNotes.id });
    if (!row) throw new ActionError("Only the person who wrote a note (or an admin) can delete it.");
    refresh();
  },
);
