const pkr = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 });

/** Formats an amount in **paisa** (integer) as "Rs 8,990". */
export function formatPrice(paisa: number) {
  return `Rs ${pkr.format(Math.round(paisa / 100))}`;
}

/** Whole rupees → paisa. */
export const rupees = (rs: number) => Math.round(rs * 100);

export function discountPercent(price: number, compareAt?: number) {
  if (!compareAt || compareAt <= price) return 0;
  return Math.round(((compareAt - price) / compareAt) * 100);
}

const dateFmt = new Intl.DateTimeFormat("en-PK", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Karachi",
});
const dateTimeFmt = new Intl.DateTimeFormat("en-PK", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Karachi",
});

/** "3 Dec 2026" in Pakistan time. */
export const formatDate = (d: Date | string) => dateFmt.format(new Date(d));
/** "3 Dec 2026, 4:05 pm" in Pakistan time. */
export const formatDateTime = (d: Date | string) => dateTimeFmt.format(new Date(d));
