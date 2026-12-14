import "server-only";
import { cookies, headers } from "next/headers";
import { desc } from "drizzle-orm";
import { db, hasDb, schema as s } from "@/db";
import type { Market, PromotionRow } from "./pricing-core";
import { USD_COUNTRIES } from "./fx-core";
import { usableUsdRate, type UsdRate } from "./fx";

/**
 * Market pricing.
 *  - Madagascar visitors see Ariary (MGA) prices, everyone else the
 *    international prices (site currency, EUR by default).
 *  - The country comes only from the hosting platform's IP geolocation
 *    (Vercel adds x-vercel-ip-country to each request; the IP itself is
 *    never read or stored here). Nothing the browser sends can set it.
 *  - Visitors in a US-dollar country see the EUR prices converted to USD with
 *    the server's EUR/USD rate (src/lib/fx.ts). No rate, an old rate, a site
 *    currency other than EUR or conversion switched off = EUR prices.
 *  - A visitor's own choice (cookie vn-cur, "MGA", "EUR" or "USD") wins;
 *    unknown country = international (EUR).
 *  - Promotions are applied here, on the server, from the database.
 */
export const CURRENCY_COOKIE = "vn-cur";
export const MGA = "MGA";

export type VisitorPricing = {
  market: Market; currency: string; source: "choice" | "geo" | "default"; country: string | null;
  /** set when prices are shown in USD (converted from EUR on the server) */
  fx: UsdRate | null;
  /** USD can be offered in the currency switch */
  usdAvailable: boolean;
};

/** Country from the platform's IP geolocation. Outside Vercel (local tests) the same header is read only in development. */
async function platformCountry(): Promise<string | null> {
  const trusted = process.env.VERCEL === "1" || process.env.NODE_ENV !== "production";
  if (!trusted) return null;
  const c = (await headers()).get("x-vercel-ip-country")?.toUpperCase() ?? "";
  return /^[A-Z]{2}$/.test(c) ? c : null;
}

export async function getVisitorPricing(intlCurrency: string): Promise<VisitorPricing> {
  // static demo (no server, no database): international prices, no request data
  if (!hasDb()) return { market: "intl", currency: intlCurrency, source: "default", country: null, fx: null, usdAvailable: false };
  const country = await platformCountry();
  const chosen = (await cookies()).get(CURRENCY_COOKIE)?.value;
  const usd = intlCurrency === "EUR" ? await usableUsdRate() : null;
  const usdAvailable = !!usd;
  const intl = (source: VisitorPricing["source"], wantUsd: boolean): VisitorPricing =>
    wantUsd && usd ? { market: "intl", currency: "USD", source, country, fx: usd, usdAvailable }
      : { market: "intl", currency: intlCurrency, source, country, fx: null, usdAvailable };
  if (chosen === MGA) return { market: "mg", currency: MGA, source: "choice", country, fx: null, usdAvailable };
  if (chosen === "USD") return intl("choice", true); // no usable rate: EUR until one is back
  if (chosen === "EUR" || chosen === intlCurrency) return intl("choice", false);
  if (country === "MG") return { market: "mg", currency: MGA, source: "geo", country, fx: null, usdAvailable };
  return intl(country ? "geo" : "default", !!country && USD_COUNTRIES.has(country));
}

export async function getPromotions(): Promise<PromotionRow[]> {
  if (!hasDb()) return [];
  return db().select().from(s.promotions).orderBy(desc(s.promotions.startsAt));
}

export { applyDiscount, bestPromotion, promoCovers, promoStatus, quoteService } from "./pricing-core";
export type { Market, PriceQuote, PromoStatus, PromotionRow } from "./pricing-core";
