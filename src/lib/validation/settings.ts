import { z } from "zod";

const rupees = z.coerce
  .number({ error: "Enter an amount in rupees." })
  .int("Whole rupees only.")
  .min(0, "Can’t be negative.")
  .max(1_000_000);
const optionalText = (max: number) => z.string().trim().max(max).optional();
const phone = z
  .string()
  .trim()
  .max(30)
  .refine((v) => !v || /^\+?[\d\s()-]{7,20}$/.test(v), "Use digits, e.g. 0300 1234567 or +92 300 1234567.")
  .optional();

/** Admin → Settings. Money in whole rupees here; the action stores paisa. */
export const settingsSchema = z.object({
  deliveryFee: rupees,
  freeDeliveryThreshold: rupees,
  storeAddress: z.string().trim().min(5, "Enter the store address.").max(160),
  phone,
  whatsapp: phone,
  email: z.union([z.literal(""), z.email("Enter a valid email.")]).optional(),
  hours: optionalText(80),
});

export type SettingsInput = z.input<typeof settingsSchema>;
