"use server";

import { headers } from "next/headers";
import { refresh } from "next/cache";
import { and, count, eq, gt, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { sessions, staffInvites, users } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getCurrentUser } from "@/lib/auth/session";
import { action, ActionError } from "@/server/safe-action";
import { hashInviteToken, INVITE_TTL_MS, inviteUrl, newInviteToken } from "@/server/invite-token";

const teamRole = z.enum(["staff", "admin"]);

/**
 * Admin: invite someone to the team. An existing account is promoted straight away;
 * otherwise a 7-day invite link is created (shown once; only its hash is stored).
 */
export const inviteStaff = action(
  {
    access: "admin",
    schema: z.object({ email: z.email("Enter a valid email.").trim().toLowerCase(), role: teamRole }),
  },
  async ({ email, role }, { user }) => {
    const [existing] = await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.email, email));
    if (existing) {
      if (existing.role === role)
        throw new ActionError(`${email} is already ${role === "admin" ? "an admin" : "on the team"}.`);
      await db.update(users).set({ role }).where(eq(users.id, existing.id));
      await db.delete(sessions).where(eq(sessions.userId, existing.id)); // re-login picks up the new role
      refresh();
      return { kind: "promoted" as const, email };
    }

    const { token, hash } = newInviteToken();
    // One live invite per email: replace any earlier pending one.
    await db.delete(staffInvites).where(and(eq(staffInvites.email, email), isNull(staffInvites.acceptedAt)));
    await db.insert(staffInvites).values({
      email,
      role,
      token: hash,
      invitedBy: user!.id,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    });
    refresh();
    return { kind: "invited" as const, email, link: inviteUrl(token) };
  },
);

/** Admin: issue a fresh link for a pending invite (the old link stops working). */
export const renewInvite = action({ access: "admin", schema: z.object({ id: z.uuid() }) }, async ({ id }) => {
  const { token, hash } = newInviteToken();
  const [row] = await db
    .update(staffInvites)
    .set({ token: hash, expiresAt: new Date(Date.now() + INVITE_TTL_MS) })
    .where(and(eq(staffInvites.id, id), isNull(staffInvites.acceptedAt)))
    .returning({ email: staffInvites.email });
  if (!row) throw new ActionError("That invite no longer exists.");
  refresh();
  return { email: row.email, link: inviteUrl(token) };
});

export const revokeInvite = action({ access: "admin", schema: z.object({ id: z.uuid() }) }, async ({ id }) => {
  await db.delete(staffInvites).where(and(eq(staffInvites.id, id), isNull(staffInvites.acceptedAt)));
  refresh();
});

/** Admin: change a team member's role, or remove them from the team (back to customer). */
export const setUserRole = action(
  {
    access: "admin",
    schema: z.object({ userId: z.string().min(1), role: z.enum(["customer", "staff", "admin"]) }),
  },
  async ({ userId, role }, { user }) => {
    if (userId === user!.id) throw new ActionError("You can’t change your own role.");
    const [target] = await db.select({ role: users.role, email: users.email }).from(users).where(eq(users.id, userId));
    if (!target) throw new ActionError("That user no longer exists.");
    if (target.role === role) return;

    await db.transaction(async (tx) => {
      if (target.role === "admin") {
        const [{ admins }] = await tx
          .select({ admins: count() })
          .from(users)
          .where(and(eq(users.role, "admin"), ne(users.id, userId)));
        if (admins === 0) throw new ActionError("The store needs at least one admin.");
      }
      await tx.update(users).set({ role }).where(eq(users.id, userId));
      // Sign them out everywhere so the new role applies immediately.
      await tx.delete(sessions).where(eq(sessions.userId, userId));
    });
    refresh();
    return { email: target.email };
  },
);

/**
 * Public (token-gated): accept an invite. New people create their account here; someone who
 * already has an account must be signed in as the invited email.
 */
export const acceptInvite = action(
  {
    access: "public",
    schema: z.object({
      token: z.string().min(20).max(100),
      name: z.string().trim().min(2, "Please enter your name.").max(80).optional(),
      password: z.string().min(8, "Use at least 8 characters.").max(128).optional(),
    }),
  },
  async ({ token, name, password }) => {
    // Claim the invite atomically so a link can only be used once.
    const [invite] = await db
      .update(staffInvites)
      .set({ acceptedAt: new Date() })
      .where(
        and(
          eq(staffInvites.token, hashInviteToken(token)),
          isNull(staffInvites.acceptedAt),
          gt(staffInvites.expiresAt, new Date()),
        ),
      )
      .returning({ id: staffInvites.id, email: staffInvites.email, role: staffInvites.role });
    if (!invite) throw new ActionError("This invite link has expired or was already used.");
    const release = () => db.update(staffInvites).set({ acceptedAt: null }).where(eq(staffInvites.id, invite.id));

    try {
      const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, invite.email));
      if (existing) {
        const current = await getCurrentUser();
        if (current?.id !== existing.id) {
          throw new ActionError(`Sign in as ${invite.email} first, then open this link again.`);
        }
        await db.update(users).set({ role: invite.role }).where(eq(users.id, existing.id));
        // Their session cookie still carries the old role: sign them out so the next login has the new one.
        await db.delete(sessions).where(eq(sessions.userId, existing.id));
        return { email: invite.email, signInAgain: true };
      }

      if (!name || !password) throw new ActionError("Please enter your name and a password.");
      const requestHeaders = await headers();
      const { user } = await auth.api.signUpEmail({
        body: { email: invite.email, name, password },
        headers: requestHeaders,
      });
      await db.update(users).set({ role: invite.role, emailVerified: true }).where(eq(users.id, user.id));
      // Replace the sign-up session (its cookie cache says "customer") with one that carries the role.
      // nextCookies writes the new session cookies onto this action's response.
      await db.delete(sessions).where(eq(sessions.userId, user.id));
      await auth.api.signInEmail({ body: { email: invite.email, password }, headers: requestHeaders });
      return { email: invite.email, signInAgain: false };
    } catch (err) {
      await release();
      throw err;
    }
  },
);
