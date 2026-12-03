import "server-only";
import { esc } from "./index";
import { formatPrice } from "@/lib/format";
import { formatPkPhone } from "@/lib/phone";
import { PAYMENT_LABEL, type PaymentMethod } from "@/lib/orders";

export type ConfirmationData = {
  orderNumber: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  province: string | null;
  paymentMethod: PaymentMethod;
  items: { name: string; size: string; color: string; quantity: number; lineTotal: number }[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  /** Absolute link to the order page. */
  orderUrl: string;
  bank: { name: string | null; title: string | null; account: string | null; iban: string | null } | null;
};

const NAVY = "#1f2a44";
const GOLD = "#c9a24a";
const IVORY = "#faf6ef";

/** Order confirmation, as table-based HTML (works in Gmail/Outlook) plus a plain-text version. */
export function orderConfirmationEmail(d: ConfirmationData) {
  const subject = `Your Orvi Fashion order ${d.orderNumber}`;
  const rows = d.items
    .map(
      (i) => `<tr>
        <td style="padding:10px 0;border-bottom:1px solid #eadfcd">${esc(i.name)}<br><span style="color:#6b6b6b;font-size:13px">${esc(i.color)} · EU ${esc(i.size)} · Qty ${i.quantity}</span></td>
        <td style="padding:10px 0;border-bottom:1px solid #eadfcd;text-align:right;white-space:nowrap">${formatPrice(i.lineTotal)}</td>
      </tr>`,
    )
    .join("");
  const totalRow = (label: string, value: string, strong = false) =>
    `<tr><td style="padding:4px 0;${strong ? "font-weight:700;font-size:16px" : "color:#6b6b6b"}">${label}</td><td style="padding:4px 0;text-align:right;${strong ? "font-weight:700;font-size:16px" : ""}">${value}</td></tr>`;
  const bankBlock =
    d.paymentMethod === "bank_transfer" && d.bank
      ? `<div style="margin-top:24px;padding:16px;border-radius:12px;background:#fff;border:1px solid #eadfcd">
          <p style="margin:0 0 8px;font-weight:700">Bank transfer details</p>
          <p style="margin:0;line-height:1.7;font-size:14px">
            ${d.bank.name ? `Bank: ${esc(d.bank.name)}<br>` : ""}${d.bank.title ? `Account title: ${esc(d.bank.title)}<br>` : ""}${d.bank.account ? `Account no: ${esc(d.bank.account)}<br>` : ""}${d.bank.iban ? `IBAN: ${esc(d.bank.iban)}<br>` : ""}
            Reference: <strong>${esc(d.orderNumber)}</strong>
          </p>
          <p style="margin:8px 0 0;font-size:13px;color:#6b6b6b">After paying, upload your receipt on the order page so we can confirm your order.</p>
        </div>`
      : "";

  const html = `<!doctype html><html><body style="margin:0;background:${IVORY};font-family:Georgia,'Times New Roman',serif;color:${NAVY}">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${IVORY}"><tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
      <tr><td style="background:${NAVY};color:${IVORY};padding:28px 32px;border-radius:16px 16px 0 0">
        <p style="margin:0;letter-spacing:4px;font-size:12px;color:${GOLD};text-transform:uppercase">Orvi Fashion</p>
        <h1 style="margin:8px 0 0;font-size:26px;font-weight:400">Thank you, ${esc(d.name.split(" ")[0])}</h1>
        <p style="margin:8px 0 0;font-family:Arial,sans-serif;font-size:14px;opacity:.85">We’ve received order <strong>${esc(d.orderNumber)}</strong> and will call you to confirm it shortly.</p>
      </td></tr>
      <tr><td style="background:#fdfaf4;padding:28px 32px;border-radius:0 0 16px 16px;font-family:Arial,sans-serif;font-size:14px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">
          ${totalRow("Subtotal", formatPrice(d.subtotal))}
          ${d.discount > 0 ? totalRow("Discount", `−${formatPrice(d.discount)}`) : ""}
          ${totalRow("Delivery", d.deliveryFee === 0 ? "Free" : formatPrice(d.deliveryFee))}
          ${totalRow("Total", formatPrice(d.total), true)}
        </table>
        <p style="margin:24px 0 4px;font-weight:700">Delivering to</p>
        <p style="margin:0;line-height:1.6">${esc(d.name)}<br>${esc(d.address)}<br>${esc(d.city)}${d.province ? `, ${esc(d.province)}` : ""}<br>${esc(formatPkPhone(d.phone))}</p>
        <p style="margin:16px 0 0">Payment: ${PAYMENT_LABEL[d.paymentMethod]}</p>
        ${bankBlock}
        <p style="margin:28px 0 0"><a href="${esc(d.orderUrl)}" style="display:inline-block;background:${GOLD};color:${NAVY};padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:700;letter-spacing:1px">View your order</a></p>
      </td></tr>
    </table>
  </td></tr></table></body></html>`;

  const text = [
    `Thank you for your order, ${d.name}.`,
    `Order ${d.orderNumber}`,
    "",
    ...d.items.map((i) => `${i.quantity} × ${i.name} (${i.color}, EU ${i.size}): ${formatPrice(i.lineTotal)}`),
    "",
    `Subtotal: ${formatPrice(d.subtotal)}`,
    ...(d.discount > 0 ? [`Discount: −${formatPrice(d.discount)}`] : []),
    `Delivery: ${d.deliveryFee === 0 ? "Free" : formatPrice(d.deliveryFee)}`,
    `Total: ${formatPrice(d.total)}`,
    "",
    `Delivering to: ${d.name}, ${d.address}, ${d.city}${d.province ? `, ${d.province}` : ""}, ${formatPkPhone(d.phone)}`,
    `Payment: ${PAYMENT_LABEL[d.paymentMethod]}`,
    ...(d.paymentMethod === "bank_transfer" && d.bank
      ? [
          "",
          "Bank transfer details:",
          d.bank.name && `Bank: ${d.bank.name}`,
          d.bank.title && `Account title: ${d.bank.title}`,
          d.bank.account && `Account no: ${d.bank.account}`,
          d.bank.iban && `IBAN: ${d.bank.iban}`,
          `Reference: ${d.orderNumber}`,
          "Upload your receipt on the order page after paying.",
        ].filter(Boolean)
      : []),
    "",
    `View your order: ${d.orderUrl}`,
  ].join("\n");

  return { subject, html, text };
}
