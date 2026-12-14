/**
 * EUR → USD display conversion, shared by the server and the dashboard.
 * USD is never a stored price: it is always EUR price × EUR/USD rate.
 */

/** Countries whose currency is the US dollar (official, or legal tender in daily use). */
export const USD_COUNTRIES = new Set([
  "US", "PR", "GU", "VI", "AS", "MP", "UM", // United States and its territories
  "EC", "SV", "PA", "TL", "FM", "MH", "PW", "BQ", "TC", "VG", "IO", "ZW",
]);

/** A rate is used only if it is a sane number and not older than this (ECB publishes on working days). */
export const FX_MAX_AGE_DAYS = 5;
/** The server asks the provider again when the last attempt is older than this. */
export const FX_REFRESH_HOURS = 6;
export const FX_MIN = 0.5, FX_MAX = 2.5;

export const validRate = (r: unknown): r is number => typeof r === "number" && Number.isFinite(r) && r >= FX_MIN && r <= FX_MAX;

/** Whole currency units (the way service prices are stored): €100 × 1.10 = $110. */
export const toUsd = (eur: number, rate: number) => Math.round(eur * rate);
/** Minor units (cents): used for monthly plan amounts. */
export const toUsdMinor = (eurMinor: number, rate: number) => Math.round(eurMinor * rate);

/** Age in days of a rate published on `date` (YYYY-MM-DD), compared with `now`. */
export function rateAgeDays(date: string, now = new Date()) {
  const t = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(t) ? Infinity : (now.getTime() - t) / 86_400_000;
}

export type FxSnapshot = { baseCurrency: "EUR"; currency: "USD"; rate: number; rateDate: string; provider: string; convertedAt: string };
