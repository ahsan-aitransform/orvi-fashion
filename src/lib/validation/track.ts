import { z } from "zod";
import { pkPhone } from "@/lib/validation/checkout";

/** Accepts "ORV-10001", "orv 10001", "#10001" or just "10001"; returns "ORV-10001". */
export function normalizeOrderNumber(input: string): string | null {
  const m = /^#?\s*(?:orv)?[\s-]*(\d{1,12})$/i.exec(input.trim());
  return m ? `ORV-${Number(m[1])}` : null;
}

export const trackSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .min(1, "Please enter your order number.")
    .transform((v, ctx) => {
      const n = normalizeOrderNumber(v);
      if (!n) {
        ctx.addIssue({ code: "custom", message: "Order numbers look like ORV-10001." });
        return z.NEVER;
      }
      return n;
    }),
  phone: z.string().trim().min(1, "Please enter the mobile number used for the order.").pipe(pkPhone),
});
