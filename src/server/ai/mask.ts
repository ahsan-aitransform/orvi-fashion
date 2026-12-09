/**
 * Backup masking of personal details in anything sent to the AI provider or shown as an answer.
 * The ai views already leave out phones, emails and addresses; this catches any that slip
 * through (e.g. typed into a review or a coupon description).
 */
const PATTERNS: [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]"],
  // Pakistani mobile numbers: +92 3xx…, 0092 3xx…, 92 3xx…, 03xx…
  [/(?<![\d+])(?:\+?92|0092|0)[\s-]?3\d{2}[\s-]?\d{3}[\s-]?\d{4}(?!\d)/g, "[phone]"],
  // CNIC 12345-1234567-1
  [/(?<!\d)\d{5}-\d{7}-\d(?!\d)/g, "[cnic]"],
];

export function maskPii(text: string) {
  return PATTERNS.reduce((t, [re, label]) => t.replace(re, label), text);
}
