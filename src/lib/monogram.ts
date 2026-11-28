/**
 * Shortest prefix of `name` that none of `others` starts with (max 3 letters), so
 * Suyash / Shiva / Shahzad get "Su", "Shi", "Sha" instead of three identical "S".
 */
export function monogram(name: string, others: string[]): string {
  const clean = name.trim();
  const rest = others.map((o) => o.trim().toLowerCase());
  const prefix = (len: number) => clean.charAt(0).toUpperCase() + clean.slice(1, len);
  for (let len = 1; len < 3; len++) {
    if (!rest.some((o) => o.startsWith(clean.slice(0, len).toLowerCase()))) return prefix(len);
  }
  return prefix(3) || "?";
}
