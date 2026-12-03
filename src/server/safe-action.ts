import "server-only";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { assertRole, AuthError, type SessionUser } from "@/lib/auth/session";

export type ActionResult<T = void> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

/** Throw inside a handler to return a friendly error (anything else is logged and hidden). */
export class ActionError extends Error {}

type Access = "public" | "customer" | "staff" | "admin";

/**
 * Wraps a Server Action body: checks the role (fresh from the DB, on every call), validates the
 * input with Zod and converts failures to an `ActionResult`, so actions never trust the client.
 *
 *   export const setRole = action({ access: "admin", schema }, async (input, { user }) => { … });
 */
export function action<S extends z.ZodType, T>(
  opts: { access: Access; schema: S },
  handler: (input: z.output<S>, ctx: { user: SessionUser | null }) => Promise<T>,
): (input: z.input<S>) => Promise<ActionResult<T>> {
  return async (raw) => {
    try {
      const user = opts.access === "public" ? null : await assertRole(opts.access);
      const parsed = opts.schema.safeParse(raw);
      if (!parsed.success) {
        const flat = z.flattenError(parsed.error);
        return {
          ok: false,
          error: flat.formErrors[0] ?? "Please check the highlighted fields.",
          fieldErrors: flat.fieldErrors as Record<string, string[] | undefined>,
        };
      }
      return { ok: true, data: await handler(parsed.data, { user }) };
    } catch (err) {
      // redirect(), notFound() and dynamic-rendering signals must propagate.
      unstable_rethrow(err);
      if (err instanceof AuthError || err instanceof ActionError) return { ok: false, error: err.message };
      console.error("[action]", err);
      return { ok: false, error: "Something went wrong. Please try again." };
    }
  };
}
