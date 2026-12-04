import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

/**
 * Email over SMTP with Nodemailer (Gmail, Zoho, Outlook, your host's mailbox…).
 * Set SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS in .env.local. Without them (local
 * development) emails are skipped and logged, so checkout still works. Never throws: a failed
 * email must not fail the order that triggered it.
 */
export const emailConfigured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

let transporter: Transporter | null = null;

function getTransporter() {
  if (transporter) return transporter;
  const port = Number(process.env.SMTP_PORT) || 465;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    // 465 = TLS from the start; 587 = STARTTLS. Override with SMTP_SECURE=true/false if needed.
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    pool: true,
    maxConnections: 2,
  });
  return transporter;
}

export async function sendEmail(msg: { to: string; subject: string; html: string; text: string }) {
  if (!emailConfigured()) {
    console.info(`[email] SMTP not set up; skipped "${msg.subject}"`);
    return { sent: false as const };
  }
  try {
    await getTransporter().sendMail({
      // Most providers (Gmail included) only send "from" the account you log in with.
      from: process.env.EMAIL_FROM || `Orvi Fashion <${process.env.SMTP_USER}>`,
      replyTo: process.env.EMAIL_REPLY_TO || undefined,
      ...msg,
    });
    return { sent: true as const };
  } catch (err) {
    console.error("[email] send failed:", err instanceof Error ? err.message : err);
    return { sent: false as const };
  }
}

/** Escape text for HTML email bodies. */
export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
