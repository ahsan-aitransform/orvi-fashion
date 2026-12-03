import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Capability token for an order's thank-you page, so a guest can view the order they just placed
 * (and upload a bank receipt) without an account. HMAC of the order number with the app secret;
 * the "order-access" prefix keeps it from being valid for anything else signed with that secret.
 */
function sign(orderNumber: string) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`order-access:${orderNumber}`).digest("base64url").slice(0, 32);
}

export const orderAccessToken = sign;

export function verifyOrderAccessToken(orderNumber: string, token: string | null | undefined) {
  if (!token) return false;
  const a = Buffer.from(sign(orderNumber));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const orderReceiptPath = (orderNumber: string, token: string) =>
  `/checkout/success?order=${encodeURIComponent(orderNumber)}&t=${encodeURIComponent(token)}`;
