import "server-only";
import { after } from "next/server";
import { sql } from "drizzle-orm";
import { db, hasDb } from "@/db";
import { getSetting } from "@/lib/data";
import type { FxState } from "@/content/defaults";
import { FX_MAX_AGE_DAYS, FX_REFRESH_HOURS, rateAgeDays, validRate } from "@/lib/fx-core";

/**
 * EUR/USD rate. Sources (no API key, nothing secret):
 *  1. Frankfurter (ECB reference rates) – https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD
 *  2. European Central Bank daily XML, if the first one fails.
 * The last good rate and its date are kept in settings "fx_state". A rate older than
 * FX_MAX_AGE_DAYS, or none at all, means prices stay in EUR: never a guessed rate.
 */
const PRIMARY = process.env.FX_API_URL || "https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD";
const FALLBACK = process.env.FX_FALLBACK_URL || "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
export const FX_PROVIDERS = { frankfurter: "Frankfurter (European Central Bank rates)", ecb: "European Central Bank" } as const;

type Fetched = { rate: number; date: string; provider: keyof typeof FX_PROVIDERS };

async function get(url: string) {
  const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000), headers: { accept: "application/json, application/xml" } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}
const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function fromFrankfurter(): Promise<Fetched> {
  const j = JSON.parse(await get(PRIMARY));
  const rate = typeof j?.rate === "number" ? j.rate : j?.rates?.USD;
  if ((j?.base ?? "EUR") !== "EUR" || !validRate(rate) || !DATE.test(String(j?.date))) throw new Error("unexpected answer");
  return { rate, date: j.date, provider: "frankfurter" };
}
async function fromEcb(): Promise<Fetched> {
  const x = await get(FALLBACK);
  const date = x.match(/time=['"](\d{4}-\d{2}-\d{2})['"]/)?.[1];
  const rate = Number(x.match(/currency=['"]USD['"]\s+rate=['"]([\d.]+)['"]/)?.[1]);
  if (!date || !validRate(rate)) throw new Error("unexpected answer");
  return { rate, date, provider: "ecb" };
}

async function save(v: FxState) {
  await db().execute(sql`insert into settings (key, value) values ('fx_state', ${JSON.stringify(v)}::jsonb)
    on conflict (key) do update set value = excluded.value, updated_at = now()`);
}

/** Ask the providers for a new rate. Keeps the previous good rate when both fail. */
export async function refreshRate(): Promise<{ ok: boolean; state: FxState }> {
  const old = await getSetting("fx_state");
  const now = new Date().toISOString();
  const errors: string[] = [];
  for (const src of [fromFrankfurter, fromEcb]) {
    try {
      const f = await src();
      // a provider answering with an older date than the one kept is ignored
      if (old.rateDate && old.rate && f.date < old.rateDate) throw new Error("older than the rate already kept");
      const state: FxState = { rate: f.rate, rateDate: f.date, provider: f.provider, fetchedAt: now, lastAttemptAt: now, lastError: errors.length ? errors.join(" · ") : null };
      await save(state);
      return { ok: true, state };
    } catch (e) {
      errors.push(`${src === fromFrankfurter ? "Frankfurter" : "ECB"}: ${e instanceof Error ? e.message : String(e)}`.slice(0, 160));
    }
  }
  const state: FxState = { ...old, lastAttemptAt: now, lastError: errors.join(" · ") };
  await save(state);
  console.error("[fx] rate update failed", state.lastError);
  return { ok: false, state };
}

let inflight: Promise<unknown> | null = null;
/** Refresh in the background after the response when the last attempt is old (one at a time). */
function scheduleRefresh(state: FxState) {
  const last = state.lastAttemptAt ? Date.parse(state.lastAttemptAt) : 0;
  if (Date.now() - last < FX_REFRESH_HOURS * 3600_000 || inflight) return;
  const run = async () => {
    // claim the slot in the database too, so parallel servers don't all call the provider
    const claimed = await db().execute(sql`update settings set value = jsonb_set(value, '{lastAttemptAt}', to_jsonb(now()::text))
      where key = 'fx_state' and coalesce((value->>'lastAttemptAt')::timestamptz, 'epoch') < now() - make_interval(hours => ${FX_REFRESH_HOURS}) returning key`);
    const rows = Array.isArray(claimed) ? claimed : (claimed as { rows?: unknown[] }).rows ?? [];
    if (!rows.length && state.lastAttemptAt) return;
    await refreshRate();
  };
  inflight = run().catch((e) => console.error("[fx] refresh failed", e)).finally(() => { inflight = null; });
  try { after(() => inflight); } catch { /* outside a request (scripts): the promise just runs */ }
}

export type UsdRate = { rate: number; rateDate: string; provider: string };

/** The rate to use now, or null (conversion off, no rate yet, or too old): then prices stay in EUR. */
export async function usableUsdRate(opts: { schedule?: boolean } = {}): Promise<UsdRate | null> {
  if (!hasDb()) return null;
  const [cfg, state] = await Promise.all([getSetting("fx"), getSetting("fx_state")]);
  if (!cfg.usdEnabled) return null;
  if (opts.schedule !== false) scheduleRefresh(state);
  if (!validRate(state.rate) || !state.rateDate || rateAgeDays(state.rateDate) > FX_MAX_AGE_DAYS) return null;
  return { rate: state.rate, rateDate: state.rateDate, provider: state.provider ?? "frankfurter" };
}

/** Status shown in the dashboard. */
export async function fxStatus() {
  const [cfg, state] = await Promise.all([getSetting("fx"), getSetting("fx_state")]);
  if (cfg.usdEnabled) scheduleRefresh(state);
  const usable = validRate(state.rate) && !!state.rateDate && rateAgeDays(state.rateDate) <= FX_MAX_AGE_DAYS;
  const failing = !!state.lastError && (!state.fetchedAt || (state.lastAttemptAt ?? "") > state.fetchedAt);
  return { ...state, usdEnabled: cfg.usdEnabled, usable, connection: !state.lastAttemptAt ? "never" as const : failing ? "error" as const : "ok" as const };
}

/** Daily job (cron): keep the rate fresh even on days without visitors. */
export async function dailyFx() {
  const [cfg, site, state] = await Promise.all([getSetting("fx"), getSetting("site"), getSetting("fx_state")]);
  if (!cfg.usdEnabled || site.currency !== "EUR") return;
  const last = state.lastAttemptAt ? Date.parse(state.lastAttemptAt) : 0;
  if (Date.now() - last >= FX_REFRESH_HOURS * 3600_000) await refreshRate();
}
