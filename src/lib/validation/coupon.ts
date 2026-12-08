import { z } from "zod";

const rupees = (label: string) =>
  z.coerce
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be whole rupees.`)
    .min(0)
    .max(10_000_000);
const optionalNumber = <T extends z.ZodType>(s: T) =>
  z.preprocess((v) => (v === "" || v === null || v === undefined ? undefined : v), s.optional());
const day = z.preprocess(
  (v) => (v === "" || v === null ? undefined : v),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.")
    .optional(),
);

/** Admin coupon form. Money in whole rupees here; the action converts to paisa. Dates are Pakistan days. */
export const couponSchema = z
  .object({
    id: z.uuid().optional(),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{3,20}$/, "3–20 letters, numbers or dashes, e.g. EID25."),
    description: z.string().trim().max(120).optional(),
    type: z.enum(["percent", "fixed"]),
    value: z.coerce.number().int("Whole numbers only.").positive("Enter the discount."),
    minOrder: optionalNumber(rupees("Minimum order")),
    maxDiscount: optionalNumber(rupees("Maximum discount").positive()),
    startsOn: day,
    expiresOn: day,
    usageLimit: optionalNumber(
      z.coerce.number().int().positive("Use a number above 0, or leave empty.").max(1_000_000),
    ),
    isActive: z.boolean().default(true),
  })
  .superRefine((c, ctx) => {
    if (c.type === "percent" && c.value > 100)
      ctx.addIssue({ code: "custom", path: ["value"], message: "Up to 100%." });
    if (c.type === "fixed" && c.value > 1_000_000)
      ctx.addIssue({ code: "custom", path: ["value"], message: "Too large." });
    if (c.startsOn && c.expiresOn && c.expiresOn < c.startsOn) {
      ctx.addIssue({ code: "custom", path: ["expiresOn"], message: "Ends before it starts." });
    }
  });

export type CouponInput = z.input<typeof couponSchema>;

/** Start / end of a Pakistan calendar day (UTC+5, no daylight saving). */
export const pkDayStart = (d: string) => new Date(`${d}T00:00:00+05:00`);
export const pkDayEnd = (d: string) => new Date(`${d}T23:59:59.999+05:00`);
/** Date → yyyy-mm-dd in Pakistan time, for the form. */
export const toPkDay = (d: Date | null) => (d ? new Date(d.getTime() + 5 * 3600_000).toISOString().slice(0, 10) : "");
