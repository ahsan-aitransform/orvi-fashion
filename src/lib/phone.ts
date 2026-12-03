/**
 * Pakistani mobile numbers. Accepts 03XXXXXXXXX, 3XXXXXXXXX, 923XXXXXXXXX, +92 3XX XXXXXXX,
 * 0092…, with spaces or dashes. Returns +923XXXXXXXXX, or null when it isn't a PK mobile.
 */
export function normalizePkPhone(input: string): string | null {
  let d = input.replace(/[\s\-().]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("0092")) d = d.slice(4);
  else if (d.startsWith("92")) d = d.slice(2);
  else if (d.startsWith("0")) d = d.slice(1);
  return /^3\d{9}$/.test(d) ? `+92${d}` : null;
}

/** +923001234567 → 0300 1234567 (how customers write it). */
export function formatPkPhone(e164: string) {
  const m = /^\+92(3\d{2})(\d{7})$/.exec(e164);
  return m ? `0${m[1]} ${m[2]}` : e164;
}

/** wa.me wants digits only: 923001234567. */
export const whatsappLink = (e164: string, text?: string) =>
  `https://wa.me/${e164.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
