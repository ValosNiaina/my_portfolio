/**
 * Quote arithmetic, shared by the dashboard (live totals) and the server (the
 * only totals that are saved). Integers in minor units; MGA has no decimals.
 */
export const decimals = (currency: string) => (currency === "MGA" ? 0 : 2);
export const factor = (currency: string) => 10 ** decimals(currency);

/** "1 234,50" / "1234.5" / "150 000" → minor units, or null when it is not a valid amount. */
export function parseAmount(input: string, currency: string): number | null {
  const s = input.replace(/[\s  ]/g, "").replace(/(Ar|€|EUR|MGA)/gi, "");
  if (!s) return 0;
  const norm = /,\d{1,2}$/.test(s) ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(norm)) return null;
  const d = decimals(currency);
  const [i, f = ""] = norm.split(".");
  if (f.length > d) return null;
  return Number(i) * factor(currency) + Number((f + "00").slice(0, d) || 0);
}

/** Minor units → "1234.50" (for inputs). */
export const toInput = (minor: number, currency: string) => {
  const d = decimals(currency);
  return d ? (minor / factor(currency)).toFixed(d) : String(minor);
};

export function formatMinor(minor: number, currency: string, locale: "en" | "fr") {
  const d = decimals(currency);
  const n = minor / factor(currency);
  const nf = new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  if (currency === "MGA") return `${nf.format(n)} Ar`;
  try {
    return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", { style: "currency", currency, minimumFractionDigits: d, maximumFractionDigits: d }).format(n);
  } catch {
    return `${nf.format(n)} ${currency}`;
  }
}

export type LineIn = { quantity: number; unitPrice: number; discountPct: number };

/** One line: quantity × unit price, minus its discount, rounded to the currency's smallest unit. */
export const lineTotal = (l: LineIn) => Math.round((l.quantity * l.unitPrice * (100 - l.discountPct)) / 100);

export function totals(lines: LineIn[], discountPct: number) {
  const subtotal = lines.reduce((n, l) => n + lineTotal(l), 0);
  const discount = Math.round((subtotal * discountPct) / 100);
  return { subtotal, discount, total: subtotal - discount };
}
