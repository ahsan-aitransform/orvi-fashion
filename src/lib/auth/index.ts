import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { normalizePkPhone } from "@/lib/phone";

/**
 * Better Auth: email + password, sessions in Postgres, a `role` column on users
 * (customer | staff | admin). Roles can never be set from the client (`input: false`);
 * only the seed script and admins (via Server Actions) change them.
 */
export const auth = betterAuth({
  appName: "Orvi Fashion",
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", usePlural: true, schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  user: {
    additionalFields: {
      role: { type: "string", required: false, defaultValue: "customer", input: false },
      phone: { type: "string", required: false, input: true },
      banned: { type: "boolean", required: false, defaultValue: false, input: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh expiry once a day
    // Signed cookie copy of the session for cheap checks in proxy.ts. Pages and Server Actions
    // bypass it (disableCookieCache), so role changes and bans apply to them immediately.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  rateLimit: {
    // On in every environment (Better Auth only enables it in production by default).
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60 * 10, max: 5 },
      "/forget-password": { window: 60 * 10, max: 3 },
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Server-side validation of client input: normalise the phone or drop it.
        before: async (user) => ({
          data: { ...user, phone: typeof user.phone === "string" ? normalizePkPhone(user.phone) : null },
        }),
      },
      update: {
        before: async (user) =>
          "phone" in user
            ? { data: { ...user, phone: typeof user.phone === "string" ? normalizePkPhone(user.phone) : null } }
            : undefined,
      },
    },
    session: {
      create: {
        // Blocked accounts can't start a session.
        before: async (session) => {
          const user = await db.query.users.findFirst({
            where: (u, { eq }) => eq(u.id, session.userId),
            columns: { banned: true },
          });
          return user?.banned ? false : undefined;
        },
      },
    },
  },
  advanced: {
    database: { generateId: () => crypto.randomUUID() },
  },
  // nextCookies must be last: it lets Server Actions that call auth.api.* set cookies.
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
