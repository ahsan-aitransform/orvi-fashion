// Order labels and constants shared by the storefront and the admin (safe for client components).

export const PROVINCES = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu & Kashmir",
] as const;

export type OrderStatus =
  "pending" | "confirmed" | "packed" | "shipped" | "out_for_delivery" | "delivered" | "cancelled" | "returned";

export const ORDER_FLOW: OrderStatus[] = ["pending", "confirmed", "packed", "shipped", "out_for_delivery", "delivered"];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

export type PaymentMethod = "cod" | "bank_transfer" | "jazzcash" | "easypaisa";
export type PaymentStatus = "unpaid" | "awaiting_verification" | "paid" | "refunded" | "failed";

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cod: "Cash on delivery",
  bank_transfer: "Bank transfer",
  jazzcash: "JazzCash",
  easypaisa: "Easypaisa",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  unpaid: "Unpaid",
  awaiting_verification: "Receipt under review",
  paid: "Paid",
  refunded: "Refunded",
  failed: "Failed",
};

/** Methods offered at checkout (the DB enum keeps bank_transfer / jazzcash / easypaisa for later). */
export const CHECKOUT_METHODS = ["cod"] as const;

export type Courier = "tcs" | "leopards" | "postex" | "trax" | "mnp";
export const COURIERS: Courier[] = ["tcs", "leopards", "postex", "trax", "mnp"];
export const COURIER_LABEL: Record<Courier, string> = {
  tcs: "TCS",
  leopards: "Leopards Courier",
  postex: "PostEx",
  trax: "Trax",
  mnp: "M&P",
};

const CLOSED: OrderStatus[] = ["cancelled", "returned"];

/**
 * Statuses an order can move to from `current`: any later step of the normal flow (so staff can
 * skip steps), cancel before it ships, return once it has shipped. Cancelled / returned are final.
 */
export function nextStatuses(current: OrderStatus): OrderStatus[] {
  if (CLOSED.includes(current)) return [];
  const i = ORDER_FLOW.indexOf(current);
  const shipped = i >= ORDER_FLOW.indexOf("shipped");
  return [...ORDER_FLOW.slice(i + 1), shipped ? "returned" : "cancelled"];
}

/** Statuses during which the order's items are taken out of stock. */
export const STOCK_HELD: OrderStatus[] = ["confirmed", "packed", "shipped", "out_for_delivery", "delivered"];
