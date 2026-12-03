import "server-only";
import { headers } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./index";
import { isAdmin, isStaff, type Role } from "./roles";

/**
 * Data Access Layer for the signed-in user. Always validated against the database (the cookie
 * cache is bypassed), so a changed role or a ban applies on the very next request.
 * Deduplicated per request with React `cache`.
 */
export const getSession = cache(async () => {
  // A session is per request and Better Auth reads the clock (expiry checks). With Cache Components
  // and runtime prefetching, headers() alone can resolve during a prerender, so opt out explicitly.
  await connection();
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true },
  });
  if (!session || session.user.banned) return null;
  return session;
});

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
};

export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await getSession();
  if (!session) return null;
  const { id, name, email, role, phone } = session.user;
  return { id, name, email, role: (role ?? "customer") as Role, phone: phone ?? null };
}

const loginUrl = (next: string) => `/login?next=${encodeURIComponent(next)}`;

/** Pages: signed-in users only. */
export async function requireUser(next = "/account") {
  const user = await getCurrentUser();
  if (!user) redirect(loginUrl(next));
  return user;
}

/** Pages: staff or admin only. Customers go home, guests go to login. */
export async function requireStaffPage(next = "/admin") {
  const user = await getCurrentUser();
  if (!user) redirect(loginUrl(next));
  if (!isStaff(user.role)) redirect("/?denied=admin");
  return user;
}

/** Pages: admin only. Staff are sent to the dashboard. */
export async function requireAdminPage(next = "/admin") {
  const user = await requireStaffPage(next);
  if (!isAdmin(user.role)) redirect("/admin?denied=admin-only");
  return user;
}

/** Thrown by `assertRole`; Server Actions turn it into an error result. */
export class AuthError extends Error {
  constructor(message = "You don’t have permission to do that.") {
    super(message);
    this.name = "AuthError";
  }
}

/** Server Actions / Route Handlers: re-check the role on every call. */
export async function assertRole(minimum: "customer" | "staff" | "admin") {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Please sign in again.");
  if (minimum === "staff" && !isStaff(user.role)) throw new AuthError();
  if (minimum === "admin" && !isAdmin(user.role)) throw new AuthError();
  return user;
}
