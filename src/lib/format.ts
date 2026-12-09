import type { Locale } from "@/i18n/config";

export function formatMoney(n: number, currency: string, locale: Locale) {
  try {
    return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${n} ${currency}`;
  }
}

/** "€450", "from €450" or "On quote". */
export function priceLabel(
  svc: { price: number | null; priceMode: string },
  currency: string,
  locale: Locale,
  t: { from: string; quote: string },
) {
  if (svc.price == null || svc.priceMode === "quote") return t.quote;
  const m = formatMoney(svc.price, currency, locale);
  return svc.priceMode === "from" ? `${t.from} ${m}` : m;
}

export const waLink = (number: string, text?: string) => {
  const digits = number.replace(/[^\d]/g, "");
  if (!digits) return "";
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
};
