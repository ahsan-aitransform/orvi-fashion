import { NextResponse, type NextRequest } from "next/server";
import { getCookieCache, getSessionCookie } from "better-auth/cookies";
import { ADMIN_ONLY_PATHS, isAdmin, isStaff } from "@/lib/auth/roles";

/**
 * First line of defence (optimistic, no database call):
 * - /admin/*   needs a session; the signed cookie cache must show a staff/admin role.
 * - /account/* needs a session cookie.
 *
 * This is not the only check: the admin layout, each admin page and every Server Action
 * re-validate the session and role against the database (src/lib/auth/session.ts).
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!getSessionCookie(request)) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }

  if (pathname.startsWith("/admin")) {
    // The cookie cache lasts 5 minutes; when it has expired we let the request through and the
    // layout's database check decides (it also refreshes the cache).
    const cached = await getCookieCache(request, {
      secret: process.env.BETTER_AUTH_SECRET,
      // Better Auth adds the __Secure- prefix when its base URL is https; match that, not NODE_ENV.
      isSecure: process.env.BETTER_AUTH_URL?.startsWith("https://") ?? false,
    }).catch(() => null);
    const role = (cached?.user as { role?: string } | undefined)?.role;
    if (cached) {
      if (!isStaff(role)) return NextResponse.redirect(new URL("/?denied=admin", request.url));
      if (!isAdmin(role) && ADMIN_ONLY_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
        return NextResponse.redirect(new URL("/admin?denied=admin-only", request.url));
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/account/:path*"],
};
