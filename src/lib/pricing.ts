import "server-only";
import { headers } from "next/headers";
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
 *  - One currency per visitor, chosen automatically: there is no public
 *    currency switch (the person asked for none) and no cookie is read.
 *    Unknown country = international (EUR). Ariary prices can be hidden in
 *    the dashboard: Madagascar visitors then see no price (on quote).
 *  - Promotions are applied here, on the server, from the database.
 */
export const MGA = "MGA";

export type VisitorPricing = {
  market: Market; currency: string; source: "geo" | "default"; country: string | null;
  /** set when prices are shown in USD (converted from EUR on the server) */
  fx: UsdRate | null;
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
  if (!hasDb()) return { market: "intl", currency: intlCurrency, source: "default", country: null, fx: null };
  const country = await platformCountry();
  // Madagascar only on a reliable detection (Ariary hidden in the dashboard = "on quote", see pricingFor)
  if (country === "MG") return { market: "mg", currency: MGA, source: "geo", country, fx: null };
  const usd = country && USD_COUNTRIES.has(country) && intlCurrency === "EUR" ? await usableUsdRate() : null;
  if (usd) return { market: "intl", currency: "USD", source: "geo", country, fx: usd };
  return { market: "intl", currency: intlCurrency, source: country ? "geo" : "default", country, fx: null };
}

/**
 * Price display for one visitor: prices hidden for everyone, or Ariary prices hidden in the
 * dashboard and the visitor is in Madagascar (they then see "On quote", like hidden prices).
 */
export function pricingFor<P extends { visible: boolean; showMga?: boolean }>(pricing: P, visitor: Pick<VisitorPricing, "market">): P {
  return pricing.visible && visitor.market === "mg" && pricing.showMga === false ? { ...pricing, visible: false } : pricing;
}

export async function getPromotions(): Promise<PromotionRow[]> {
  if (!hasDb()) return [];
  return db().select().from(s.promotions).orderBy(desc(s.promotions.startsAt));
}

export { applyDiscount, bestPromotion, promoCovers, promoStatus, quoteService } from "./pricing-core";
export type { Market, PriceQuote, PromoStatus, PromotionRow } from "./pricing-core";
