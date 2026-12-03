import "server-only";
import { Resend } from "resend";

let client: Resend | null = null;

/**
 * Sends one email with Resend. Without RESEND_API_KEY (local development) the email is skipped
 * and logged, so checkout works before email is set up. Never throws: a failed email must not
 * fail the order that triggered it.
 */
export async function sendEmail(msg: { to: string; subject: string; html: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(`[email] RESEND_API_KEY not set; skipped "${msg.subject}"`);
    return { sent: false as const };
  }
  client ??= new Resend(key);
  const from = process.env.EMAIL_FROM || "Orvi Fashion <onboarding@resend.dev>";
  try {
    const { error } = await client.emails.send({ from, ...msg });
    if (error) {
      console.error("[email] send failed:", error.message);
      return { sent: false as const };
    }
    return { sent: true as const };
  } catch (err) {
    console.error("[email] send failed:", err);
    return { sent: false as const };
  }
}

/** Escape text for HTML email bodies. */
export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
