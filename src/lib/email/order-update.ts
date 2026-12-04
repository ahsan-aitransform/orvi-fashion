import "server-only";
import { esc } from "./index";
import { formatPrice } from "@/lib/format";
import { COURIER_LABEL, type Courier } from "@/lib/orders";

const NAVY = "#1f2a44";
const GOLD = "#c9a24a";
const IVORY = "#faf6ef";

type Base = { orderNumber: string; name: string; total: number; orderUrl: string };

function layout(title: string, intro: string, body: string, orderUrl: string) {
  return `<!doctype html><html><body style="margin:0;background:${IVORY};font-family:Georgia,'Times New Roman',serif;color:${NAVY}">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${IVORY}"><tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
      <tr><td style="background:${NAVY};color:${IVORY};padding:28px 32px;border-radius:16px 16px 0 0">
        <p style="margin:0;letter-spacing:4px;font-size:12px;color:${GOLD};text-transform:uppercase">Orvi Fashion</p>
        <h1 style="margin:8px 0 0;font-size:26px;font-weight:400">${title}</h1>
        <p style="margin:8px 0 0;font-family:Arial,sans-serif;font-size:14px;opacity:.85">${intro}</p>
      </td></tr>
      <tr><td style="background:#fdfaf4;padding:28px 32px;border-radius:0 0 16px 16px;font-family:Arial,sans-serif;font-size:14px;line-height:1.6">
        ${body}
        <p style="margin:28px 0 0"><a href="${esc(orderUrl)}" style="display:inline-block;background:${GOLD};color:${NAVY};padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:700;letter-spacing:1px">View your order</a></p>
      </td></tr>
    </table>
  </td></tr></table></body></html>`;
}

/** "Your order is on its way" with courier and tracking number. */
export function orderDispatchedEmail(d: Base & { courier: Courier; trackingNumber: string; note?: string | null }) {
  const courier = COURIER_LABEL[d.courier];
  const subject = `Your Orvi Fashion order ${d.orderNumber} is on its way`;
  const html = layout(
    "Your order is on its way",
    `Hi ${esc(d.name.split(" ")[0])}, order <strong>${esc(d.orderNumber)}</strong> has been dispatched.`,
    `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;background:#fff;border:1px solid #eadfcd;border-radius:12px">
       <tr><td style="padding:16px">
         <p style="margin:0;color:#6b6b6b;font-size:12px;letter-spacing:2px;text-transform:uppercase">Courier</p>
         <p style="margin:2px 0 12px;font-size:16px;font-weight:700">${esc(courier)}</p>
         <p style="margin:0;color:#6b6b6b;font-size:12px;letter-spacing:2px;text-transform:uppercase">Tracking number</p>
         <p style="margin:2px 0 0;font-size:18px;font-weight:700;letter-spacing:1px">${esc(d.trackingNumber)}</p>
       </td></tr>
     </table>
     <p style="margin:16px 0 0">Track your parcel on the ${esc(courier)} website with this number. Please keep <strong>${formatPrice(d.total)}</strong> in cash ready for the rider.</p>
     ${d.note ? `<p style="margin:12px 0 0;color:#6b6b6b">${esc(d.note)}</p>` : ""}`,
    d.orderUrl,
  );
  const text = [
    `Hi ${d.name}, your Orvi Fashion order ${d.orderNumber} has been dispatched.`,
    "",
    `Courier: ${courier}`,
    `Tracking number: ${d.trackingNumber}`,
    "",
    `Please keep ${formatPrice(d.total)} in cash ready for the rider.`,
    ...(d.note ? ["", d.note] : []),
    "",
    `View your order: ${d.orderUrl}`,
  ].join("\n");
  return { subject, html, text };
}

export function orderCancelledEmail(d: Base & { note?: string | null }) {
  const subject = `Your Orvi Fashion order ${d.orderNumber} was cancelled`;
  const html = layout(
    "Order cancelled",
    `Hi ${esc(d.name.split(" ")[0])}, order <strong>${esc(d.orderNumber)}</strong> has been cancelled.`,
    `<p style="margin:0">${d.note ? esc(d.note) : "If this is unexpected, reply to this email or call us and we’ll help."}</p>`,
    d.orderUrl,
  );
  const text = `Hi ${d.name}, your Orvi Fashion order ${d.orderNumber} has been cancelled.\n\n${d.note ?? "If this is unexpected, reply to this email or call us and we’ll help."}\n\nView your order: ${d.orderUrl}`;
  return { subject, html, text };
}
