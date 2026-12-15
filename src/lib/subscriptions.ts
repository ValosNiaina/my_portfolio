import "server-only";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, hasDb, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { getVisitorPricing, pricingFor } from "@/lib/pricing";
import { formatMoney } from "@/lib/format";
import { todayMg } from "@/lib/revenue";
import { factor } from "@/lib/quote-core";
import { toUsd } from "@/lib/fx-core";

export type Plan = typeof s.plans.$inferSelect;
export type Subscription = typeof s.subscriptions.$inferSelect;
export type Period = typeof s.subscriptionPeriods.$inferSelect;
export const SUB_STATUS = ["requested", "active", "paused", "cancelled"] as const;
export type SubStatus = (typeof SUB_STATUS)[number];

/* ── Dates (YYYY-MM-DD, Madagascar calendar) ── */

const ymd = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
/** Same day `n` months later, kept on the subscription's anchor day (31 → 30/28 in short months). */
export function addMonths(date: string, n: number, anchorDay?: number) {
  const [y, m, d] = date.split("-").map(Number);
  const t = y * 12 + (m - 1) + n;
  const ny = Math.floor(t / 12), nm = (t % 12) + 1;
  return ymd(ny, nm, Math.min(anchorDay ?? d, daysIn(ny, nm)));
}
export function addDaysStr(date: string, n: number) {
  const t = new Date(`${date}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
/** The month that starts on `start`: last day included. */
export function periodRange(start: string, anchorDay: number) {
  const next = addMonths(start, 1, anchorDay);
  return { startsOn: start, endsOn: addDaysStr(next, -1), next };
}

/* ── Prices ── */

/** Monthly price of a plan for a market, in minor units, or null when not set (on request). Never converted. */
export function planAmount(p: Pick<Plan, "price" | "priceMga">, market: "mg" | "intl", intlCurrency: string, usdRate?: number | null) {
  if (market === "intl" && usdRate) { // USD visitors: EUR price × rate, whole dollars (as shown on the site)
    return { currency: "USD", amount: p.price == null ? null : toUsd(p.price, usdRate) * 100, baseAmount: p.price == null ? null : p.price * factor(intlCurrency) };
  }
  const currency = market === "mg" ? "MGA" : intlCurrency;
  const whole = market === "mg" ? p.priceMga : p.price;
  return { currency, amount: whole == null ? null : whole * factor(currency), baseAmount: null };
}

/* ── Periods & renewal ── */

async function addPeriod(sub: Subscription, startsOn: string) {
  const anchor = Number((sub.startedOn ?? startsOn).slice(8, 10));
  const r = periodRange(startsOn, anchor);
  const [p] = await db().insert(s.subscriptionPeriods).values({ subscriptionId: sub.id, startsOn: r.startsOn, endsOn: r.endsOn, amount: sub.amount, currency: sub.currency })
    .onConflictDoNothing().returning();
  if (p) await db().insert(s.reminders).values({ dueOn: r.startsOn, note: `Subscription payment due · ${sub.clientName} · ${sub.planName}`, auto: `sub:${sub.id}:${r.startsOn}` }).onConflictDoNothing();
  return r.next;
}

/** First period, starting on `start`. */
export async function startPeriods(sub: Subscription, start: string) {
  await addPeriod({ ...sub, startedOn: sub.startedOn ?? start }, start);
}

/**
 * Renewal: for every active subscription, add the months that have started
 * since its last period (at most 24 at once). Safe to run again.
 */
export async function renewSubscriptions() {
  const today = todayMg();
  const active = await db().select().from(s.subscriptions).where(eq(s.subscriptions.status, "active"));
  let added = 0;
  for (const sub of active) {
    const [last] = await db().select().from(s.subscriptionPeriods).where(eq(s.subscriptionPeriods.subscriptionId, sub.id)).orderBy(desc(s.subscriptionPeriods.startsOn)).limit(1);
    if (!last) continue;
    let next = addDaysStr(last.endsOn, 1);
    for (let i = 0; i < 24 && next <= today; i++) { next = await addPeriod(sub, next); added++; }
  }
  return added;
}

/** Mark the payment reminder of a period done once it is paid (and open again if the payment goes). */
export async function syncPeriodReminder(sub: Pick<Subscription, "id">, period: Pick<Period, "startsOn" | "paymentId">) {
  await db().update(s.reminders).set({ doneAt: period.paymentId ? new Date() : null }).where(eq(s.reminders.auto, `sub:${sub.id}:${period.startsOn}`));
}

/**
 * Pause / end: months that have not started yet (and are unpaid) are removed with their
 * reminders. Months already started and unpaid keep their reminder: that money is still owed.
 * With all = true (subscription deleted) every open reminder is closed.
 */
export async function closeSubReminders(subId: number, all = false) {
  const today = todayMg();
  const mine = sql`${s.reminders.auto} like ${`sub:${subId}:%`}`;
  await db().update(s.reminders).set({ doneAt: new Date() }).where(and(mine, isNull(s.reminders.doneAt), all ? undefined : sql`${s.reminders.dueOn} > ${today}`));
  if (!all) await db().delete(s.subscriptionPeriods).where(and(eq(s.subscriptionPeriods.subscriptionId, subId), isNull(s.subscriptionPeriods.paymentId), sql`${s.subscriptionPeriods.startsOn} > ${today}`));
}

/* ── Lists ── */

export async function listSubscriptions() {
  const subs = await db().select().from(s.subscriptions).orderBy(asc(sql`case ${s.subscriptions.status} when 'requested' then 0 when 'active' then 1 when 'paused' then 2 else 3 end`), desc(s.subscriptions.createdAt));
  const periods = subs.length ? await db().select().from(s.subscriptionPeriods).where(inArray(s.subscriptionPeriods.subscriptionId, subs.map((x) => x.id))).orderBy(desc(s.subscriptionPeriods.startsOn)) : [];
  const today = todayMg();
  return subs.map((x) => {
    const mine = periods.filter((p) => p.subscriptionId === x.id);
    const current = mine.find((p) => p.startsOn <= today && p.endsOn >= today) ?? mine[0] ?? null;
    const unpaid = mine.filter((p) => !p.paymentId && p.startsOn <= today).length;
    return { ...x, current, unpaid, next: x.status === "active" && current ? addDaysStr(current.endsOn, 1) : null };
  });
}

/** Active subscriptions per currency: count and monthly total (only those with a price). */
export async function monthlySummary() {
  const rows = await db().select({ currency: s.subscriptions.currency, n: sql<number>`count(*)::int`, total: sql<number>`coalesce(sum(${s.subscriptions.amount}), 0)::bigint` })
    .from(s.subscriptions).where(eq(s.subscriptions.status, "active")).groupBy(s.subscriptions.currency);
  return rows.map((r) => ({ currency: r.currency, n: Number(r.n), total: Number(r.total) }));
}

export async function newRequestsCount() {
  const [r] = await db().select({ n: sql<number>`count(*)::int` }).from(s.subscriptions).where(eq(s.subscriptions.status, "requested"));
  return Number(r?.n ?? 0);
}

/** Published plans for the public site, in order. */
export async function publicPlans() {
  return db().select().from(s.plans).where(eq(s.plans.active, true)).orderBy(asc(s.plans.sort), asc(s.plans.id));
}

/** Plan cards for the public Services page, in the visitor's language and market (prices hidden when prices are hidden on the site). */
export async function publicPlanCards(locale: "en" | "fr") {
  if (!hasDb() || process.env.PAGES_EXPORT) return [];
  const [rows, site, pricing] = await Promise.all([publicPlans().catch(() => []), getSetting("site"), getSetting("pricing")]);
  if (!rows.length) return [];
  const v = await getVisitorPricing(site.currency);
  const fr = locale === "fr";
  return rows.map((p) => {
    const whole = v.market === "mg" ? p.priceMga : p.price == null ? null : v.fx ? toUsd(p.price, v.fx.rate) : p.price;
    const currency = v.market === "mg" ? "MGA" : v.currency;
    return {
      id: p.id,
      name: (fr ? p.nameFr : p.nameEn) || p.nameEn,
      description: (fr ? p.descriptionFr : p.descriptionEn) || p.descriptionEn,
      features: ((fr ? p.featuresFr : p.featuresEn) || p.featuresEn).split("\n").map((x) => x.trim()).filter(Boolean),
      requestsPerMonth: p.requestsPerMonth,
      price: pricingFor(pricing, v).visible !== false && whole != null ? formatMoney(whole, currency, locale) : null,
    };
  });
}
export type PlanCard = Awaited<ReturnType<typeof publicPlanCards>>[number];
