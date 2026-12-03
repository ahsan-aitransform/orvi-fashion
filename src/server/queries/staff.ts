import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db";
import { staffInvites, users } from "@/db/schema";
import { hashInviteToken } from "@/server/invite-token";
import { assertRole } from "@/lib/auth/session";

/** Staff and admins, admins first. */
export async function listTeam() {
  await assertRole("admin");
  return db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, createdAt: users.createdAt })
    .from(users)
    .where(inArray(users.role, ["staff", "admin"]))
    .orderBy(desc(users.role), asc(users.name));
}

export async function listPendingInvites() {
  await assertRole("admin");
  return db
    .select({
      id: staffInvites.id,
      email: staffInvites.email,
      role: staffInvites.role,
      expiresAt: staffInvites.expiresAt,
      createdAt: staffInvites.createdAt,
    })
    .from(staffInvites)
    .where(and(isNull(staffInvites.acceptedAt), gt(staffInvites.expiresAt, new Date())))
    .orderBy(desc(staffInvites.createdAt));
}

/** Looks up a still-valid invite from the raw token in the link. */
export async function findValidInvite(token: string) {
  await connection(); // compares against the current time: always per request
  const [invite] = await db
    .select({ id: staffInvites.id, email: staffInvites.email, role: staffInvites.role })
    .from(staffInvites)
    .where(
      and(
        eq(staffInvites.token, hashInviteToken(token)),
        isNull(staffInvites.acceptedAt),
        gt(staffInvites.expiresAt, new Date()),
      ),
    )
    .limit(1);
  if (!invite) return null;
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, invite.email)).limit(1);
  return { ...invite, hasAccount: !!existing };
}
