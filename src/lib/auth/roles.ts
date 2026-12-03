/** Role helpers shared by server and client code. */
export const ROLES = ["customer", "staff", "admin"] as const;
export type Role = (typeof ROLES)[number];

/** Roles allowed into /admin. */
export const STAFF_ROLES: readonly Role[] = ["staff", "admin"];

export const isStaff = (role: string | null | undefined): role is "staff" | "admin" =>
  role === "staff" || role === "admin";
export const isAdmin = (role: string | null | undefined): role is "admin" => role === "admin";

export const ROLE_LABEL: Record<Role, string> = { customer: "Customer", staff: "Staff", admin: "Admin" };

/** Admin pages that staff may not open (enforced in proxy, the page and every action). */
export const ADMIN_ONLY_PATHS = ["/admin/staff", "/admin/settings"];

/**
 * Where to send someone after login. `next` must be a same-site path (no protocol, no "//"),
 * otherwise it falls back, which prevents open redirects.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/account") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
