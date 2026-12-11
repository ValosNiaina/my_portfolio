/**
 * Pure pricing rules shared by the server (public prices, orders) and the
 * dashboard (previews). No request data and no database access here.
 */
import type { promotions } from "@/db/schema";

export type Market = "mg" | "intl";
/* ── Promotions ─────────────────────────────────────────── */

export type PromotionRow = typeof promotions.$inferSelect;
export type PromoStatus = "draft" | "disabled" | "scheduled" | "active" | "expired";

export function promoStatus(p: Pick<PromotionRow, "state" | "startsAt" | "endsAt">, now = new Date()): PromoStatus {
  if (p.state === "draft") return "draft";
  if (p.state === "off") return "disabled";
  if (now < p.startsAt) return "scheduled";
  if (now >= p.endsAt) return "expired";
  return "active";
}

export function promoCovers(p: Pick<PromotionRow, "allServices" | "serviceIds" | "subcategoryIds" | "market">, svc: { id: number; subcategoryId: number | null }, market: Market | "any" = "any") {
  if (market !== "any" && p.market !== "all" && p.market !== market) return false;
  return p.allServices || p.serviceIds.includes(svc.id) || (svc.subcategoryId != null && p.subcategoryIds.includes(svc.subcategoryId));
}

/** Discounted price = original × (1 − discount / 100), rounded to a whole unit, never below 0. */
export function applyDiscount(price: number, pct: number) {
  const p = Math.min(100, Math.max(0, pct));
  return Math.max(0, Math.round(price * (1 - p / 100)));
}

/**
 * The promotion that applies to a service in a market: the live one with the
 * highest priority (then the biggest discount, then the one ending first).
 * Discounts never add up.
 */
export function bestPromotion(promos: PromotionRow[], svc: { id: number; subcategoryId: number | null }, market: Market, now = new Date()) {
  const live = promos.filter((p) => promoStatus(p, now) === "active" && promoCovers(p, svc, market));
  live.sort((a, b) => b.priority - a.priority || b.discountPct - a.discountPct || a.endsAt.getTime() - b.endsAt.getTime());
  return live[0] ?? null;
}

export type PriceQuote = {
  /** what the visitor pays (after promotion); null = on quote */
  price: number | null;
  priceMode: "fixed" | "from" | "quote";
  originalPrice: number | null;
  promo: { id: number; name: string; pct: number; endsAt: string; showEndDate: boolean; descriptionEn: string; descriptionFr: string } | null;
};

/** Price of one service for a market, with its promotion. */
export function quoteService(
  svc: { id: number; subcategoryId: number | null; price: number | null; priceMga: number | null; priceMode: "fixed" | "from" | "quote" },
  market: Market, promos: PromotionRow[], now = new Date(),
): PriceQuote {
  const base = market === "mg" ? svc.priceMga : svc.price;
  if (base == null || svc.priceMode === "quote") return { price: null, priceMode: "quote", originalPrice: null, promo: null };
  const p = bestPromotion(promos, svc, market, now);
  if (!p) return { price: base, priceMode: svc.priceMode, originalPrice: null, promo: null };
  return {
    price: applyDiscount(base, p.discountPct), priceMode: svc.priceMode, originalPrice: base,
    promo: { id: p.id, name: p.name, pct: p.discountPct, endsAt: p.endsAt.toISOString(), showEndDate: p.showEndDate, descriptionEn: p.descriptionEn, descriptionFr: p.descriptionFr },
  };
}
