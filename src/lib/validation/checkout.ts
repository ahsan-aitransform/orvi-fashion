import { z } from "zod";
import { normalizePkPhone } from "@/lib/phone";
import { CHECKOUT_METHODS, PROVINCES } from "@/lib/orders";

/** Pakistani mobile, normalised to +923XXXXXXXXX. */
export const pkPhone = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const p = normalizePkPhone(v);
    if (!p) {
      ctx.addIssue({ code: "custom", message: "Use a Pakistani mobile number, e.g. 0300 1234567." });
      return z.NEVER;
    }
    return p;
  });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null);

/** Shipping details: used by the checkout form (browser) and placeOrder (server). */
export const shippingSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(80),
  phone: z.string().trim().min(1, "Please enter your mobile number.").pipe(pkPhone),
  email: z
    .string()
    .trim()
    .min(1, "Please enter your email.")
    .max(120)
    .refine((v) => v === "" || z.email().safeParse(v).success, "Please enter a valid email.")
    .transform((v) => v.toLowerCase()),
  address: z.string().trim().min(6, "Please enter your house, street and area.").max(240),
  city: z.string().trim().min(2, "Please enter your city.").max(60),
  province: z.enum(PROVINCES, "Please choose your province."),
  postalCode: z
    .string()
    .trim()
    .regex(/^(\d{5})?$/, "Postal code is 5 digits.")
    .transform((v) => v || null),
  note: optionalText(500),
});

export const paymentMethodSchema = z.enum(CHECKOUT_METHODS, "Please choose a payment method.");

export const addressSchema = shippingSchema.omit({ email: true, note: true }).extend({
  label: z.string().trim().min(1).max(30).default("Home"),
  isDefault: z.boolean().default(false),
});
