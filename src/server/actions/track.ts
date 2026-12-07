"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { trackSchema } from "@/lib/validation/track";
import { orderAccessToken } from "@/server/order-token";
import { clientIp, rateLimit } from "@/server/rate-limit";
import { action, ActionError } from "@/server/safe-action";

const NOT_FOUND = "We couldn’t find an order with that number and mobile number. Please check both and try again.";

/**
 * Public order lookup: order number + the mobile number on the order. Limited per IP and per order
 * number so phone numbers can't be guessed. Wrong number and wrong phone give the same answer, so
 * nobody learns which orders exist. On a match it returns the link to the order's tracking view.
 */
export const trackOrder = action({ access: "public", schema: trackSchema }, async ({ orderNumber, phone }) => {
  const [byIp, byOrder] = await Promise.all([
    rateLimit("track-ip", await clientIp(), { limit: 20, windowSec: 600 }),
    rateLimit("track-order", orderNumber, { limit: 8, windowSec: 600 }),
  ]);
  if (!byIp.ok || !byOrder.ok) {
    throw new ActionError("Too many tries. Please wait a few minutes, or WhatsApp us with your order number.");
  }

  const [order] = await db
    .select({ phone: orders.shippingPhone })
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber));
  if (!order || order.phone !== phone) throw new ActionError(NOT_FOUND);

  const t = orderAccessToken(orderNumber);
  return { href: `/track?order=${encodeURIComponent(orderNumber)}&t=${encodeURIComponent(t)}` };
});
