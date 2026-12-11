import "server-only";
import { cookies, headers } from "next/headers";
import { desc } from "drizzle-orm";
import { db, hasDb, schema as s } from "@/db";
import type { Market, PromotionRow } from "./pricing-core";

/**
 * Market pricing.
 *  - Madagascar visitors see Ariary (MGA) prices, everyone else the
 *    international prices (site currency, EUR by default).
 *  - The country comes only from the hosting platform's IP geolocation
 *    (Vercel adds x-vercel-ip-country to each request; the IP itself is
 *    never read or stored here). Nothing the browser sends can set it.
 *  - A visitor's own choice (cookie vn-cur, "MGA" or "EUR") wins; unknown
 *    country = international.
 *  - Promotions are applied here, on the server, from the database.
 */
export const CURRENCY_COOKIE = "vn-cur";
export const MGA = "MGA";

export type VisitorPricing = { market: Market; currency: string; source: "choice" | "geo" | "default"; country: string | null };

/** Country from the platform's IP geolocation. Outside Vercel (local tests) the same header is read only in development. */
async function platformCountry(): Promise<string | null> {
  const trusted = process.env.VERCEL === "1" || process.env.NODE_ENV !== "production";
  if (!trusted) return null;
  const c = (await headers()).get("x-vercel-ip-country")?.toUpperCase() ?? "";
  return /^[A-Z]{2}$/.test(c) ? c : null;
}

export async function getVisitorPricing(intlCurrency: string): Promise<VisitorPricing> {
  // static demo (no server, no database): international prices, no request data
  if (!hasDb()) return { market: "intl", currency: intlCurrency, source: "default", country: null };
  const country = await platformCountry();
  const chosen = (await cookies()).get(CURRENCY_COOKIE)?.value;
  if (chosen === MGA) return { market: "mg", currency: MGA, source: "choice", country };
  if (chosen === "EUR" || chosen === intlCurrency) return { market: "intl", currency: intlCurrency, source: "choice", country };
  if (country === "MG") return { market: "mg", currency: MGA, source: "geo", country };
  return { market: "intl", currency: intlCurrency, source: country ? "geo" : "default", country };
}

export async function getPromotions(): Promise<PromotionRow[]> {
  if (!hasDb()) return [];
  return db().select().from(s.promotions).orderBy(desc(s.promotions.startsAt));
}

export { applyDiscount, bestPromotion, promoCovers, promoStatus, quoteService } from "./pricing-core";
export type { Market, PriceQuote, PromoStatus, PromotionRow } from "./pricing-core";
