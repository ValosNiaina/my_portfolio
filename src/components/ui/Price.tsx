"use client";
import { useEffect, useState } from "react";
import { useSite } from "@/components/providers/SiteProvider";
import { formatMoney } from "@/lib/format";
import type { PriceQuote } from "@/lib/pricing-core";

/** What a public price needs; the numbers are already final, computed on the server. */
export type PriceInfo = { price: number | null; priceMode: string; originalPrice?: number | null; promo?: PriceQuote["promo"] };

export const isQuote = (p: { price: number | null; priceMode: string }) => p.price == null || p.priceMode === "quote";

/**
 * Lowest public price among services (after promotions), for "from …" lines.
 * Returns the service itself so a running promotion shows with it.
 */
export function cheapest<T extends PriceInfo>(list: T[]): T | null {
  return list.filter((s) => !isQuote(s)).reduce<T | null>((m, s) => (m == null || s.price! < m.price! ? s : m), null);
}

/** Text that replaces a price that isn't shown ("On quote" or, when set in the dashboard, "Contact for pricing"). */
export function useQuoteText() {
  const { t, data } = useSite();
  return {
    quote: !data.pricing.visible && data.pricing.hiddenLabel === "contact" ? t.services.contactPricing : t.services.quote,
    cta: !data.pricing.visible && data.pricing.hiddenLabel === "contact" ? t.services.contactPricing : t.services.requestQuote,
  };
}

/** True until the promotion's end time passes in the visitor's browser (the server already decided it was running). */
function usePromoLive(promo: PriceInfo["promo"]) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!promo) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [promo]);
  if (!promo) return { live: false, left: null as number | null };
  const end = Date.parse(promo.endsAt);
  return { live: now == null || now < end, left: now == null ? null : end - now };
}

function duration(ms: number, locale: string) {
  const m = Math.max(1, Math.round(ms / 60000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), min = m % 60;
  const u = locale === "fr" ? { d: "j", h: "h", m: "min" } : { d: "d", h: "h", m: "m" };
  return d ? `${d}${u.d} ${h}${u.h}` : h ? `${h}${u.h} ${min}${u.m}` : `${min}${u.m}`;
}

/**
 * A service price in the visitor's currency. With a running promotion: the
 * original price struck through, the offer price, a "-50%" badge and, when
 * chosen in the dashboard, the end date (a countdown in the last 48 hours).
 */
export function Price({ s, size = "md", from = true, className = "", showEnd = true }: {
  s: PriceInfo; size?: "sm" | "md" | "lg"; from?: boolean; className?: string; showEnd?: boolean;
}) {
  const { t, locale, data } = useSite();
  const q = useQuoteText();
  const { live, left } = usePromoLive(s.promo);
  if (isQuote(s)) return <span className={`text-[var(--muted)] ${className}`}>{q.quote}</span>;
  const money = (n: number) => formatMoney(n, data.market.currency, locale);
  const promo = live && s.promo && s.originalPrice != null ? s.promo : null;
  const shown = promo ? s.price! : s.originalPrice ?? s.price!;
  const fromWord = from && s.priceMode === "from" ? <span className={`${size === "sm" ? "text-[0.8em]" : "text-[13px]"} font-normal tracking-normal text-[var(--muted)] mr-1.5`}>{t.services.from}</span> : null;
  const big = size === "lg" ? "text-[44px] md:text-[52px] tracking-[-0.05em] leading-none" : size === "md" ? "text-[20px] md:text-[24px]" : "text-[15px]";
  if (!promo) return <span className={`font-medium tabular-nums ${size === "lg" ? "" : "whitespace-nowrap"} ${big} ${className}`}>{fromWord}{money(shown)}</span>;
  const end = new Date(promo.endsAt);
  const endText = left != null && left < 48 * 3600_000
    ? t.services.promo.endsIn.replace("{time}", duration(left, locale))
    : t.services.promo.until.replace("{date}", end.toLocaleDateString(locale === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long" }));
  const desc = locale === "fr" ? promo.descriptionFr || promo.descriptionEn : promo.descriptionEn;
  const badge = (
    <span className="rounded-full bg-[var(--ink)] text-[var(--bg)] px-2 py-0.5 text-[12px] font-semibold tabular-nums self-center" aria-label={`${t.services.promo.badge} -${promo.pct}%`}>
      -{promo.pct}%
    </span>
  );
  const was = <del className={`text-[var(--muted)] tabular-nums ${size === "sm" ? "text-[0.85em]" : "text-[14px]"}`} aria-label={t.services.promo.was} data-original>{money(s.originalPrice!)}</del>;
  const final = (
    <span className={`font-semibold tabular-nums ${size === "lg" ? "" : "whitespace-nowrap"} ${big}`} data-final>
      <span className="sr-only">{t.services.promo.now}: </span>{fromWord}{money(s.price!)}
    </span>
  );
  return (
    <span className={`inline-flex flex-col items-start md:items-end gap-1 ${className}`} data-promo={promo.id}>
      {size === "sm" ? (
        <span className="flex items-baseline gap-2 flex-wrap md:justify-end">{badge}{was}{final}</span>
      ) : (
        <>
          <span className="flex items-center gap-2">{badge}{was}</span>
          {final}
        </>
      )}
      {showEnd && (promo.showEndDate || desc) ? (
        <span className="label !text-[11px] text-[var(--muted)]" suppressHydrationWarning>
          {[desc || promo.name, showEnd && promo.showEndDate ? endText : ""].filter(Boolean).join(" · ")}
        </span>
      ) : null}
    </span>
  );
}
