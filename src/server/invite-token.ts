import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** Invite links carry a random token; only its SHA-256 is stored, so a DB leak can't be replayed. */
export function newInviteToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashInviteToken(token) };
}

export const hashInviteToken = (token: string) => createHash("sha256").update(token).digest("hex");

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function inviteUrl(token: string) {
  const base = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return new URL(`/invite/${token}`, base).toString();
}
