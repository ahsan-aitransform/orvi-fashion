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

/** Methods that can be chosen at checkout today (JazzCash / Easypaisa are shown as "coming soon"). */
export const CHECKOUT_METHODS = ["cod", "bank_transfer"] as const;

export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;
export const RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];
