// All money is stored and computed as integer paise (₹1 = 100 paise).
// Floats never touch a balance, so ₹0.1 + ₹0.2 can't turn into ₹0.30000000000000004.

export const MAX_AMOUNT_PAISE = 10_00_000 * 100; // ₹10 lakh: well above any flat expense

/** Parses user input like "250", "1,250.5" or "₹99.99" into paise. Returns null if invalid. */
export function parseRupees(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, fraction = ""] = cleaned.split(".");
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(paise) || paise <= 0 || paise > MAX_AMOUNT_PAISE) return null;
  return paise;
}

const wholeFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const paiseFormat = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 125000 → "₹1,250", 125050 → "₹1,250.50", Indian digit grouping (₹1,00,000). */
export function formatINR(paise: number): string {
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(paise);
  const body = abs % 100 === 0 ? wholeFormat.format(abs / 100) : paiseFormat.format(abs / 100);
  return `${sign}₹${body}`;
}

/** Paise → the plain string an <input> should show when editing ("1250.5" → "1250.50"). */
export function toRupeeInput(paise: number): string {
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}
