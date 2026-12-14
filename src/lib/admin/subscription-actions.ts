"use server";
import { and, eq, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { formatMinor, parseAmount } from "@/lib/quote-core";
import { METHODS, todayMg } from "@/lib/revenue";
import { closeSubReminders, planAmount, startPeriods, syncPeriodReminder } from "@/lib/subscriptions";
import { refreshAdmin, refreshPublicSite } from "@/lib/revalidate";
import { auditNote, changesBetween } from "@/lib/audit";
import { adminAction, userError } from "./action";

const M = "subscriptions";
const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.");
const price = z.number().int().min(0).max(100_000_000).nullable();

/* ── Plans ── */

const planSchema = z.object({
  id: z.number().int().nullable(),
  nameEn: z.string().trim().min(1, "Required").max(120), nameFr: z.string().trim().max(120),
  descriptionEn: z.string().trim().max(1000), descriptionFr: z.string().trim().max(1000),
  featuresEn: z.string().trim().max(3000), featuresFr: z.string().trim().max(3000),
  requestsPerMonth: z.number().int().min(1).max(1000).nullable(),
  price, priceMga: price, active: z.boolean(), sort: z.number().int().min(0).max(1000),
});

export const savePlan = adminAction(planSchema, async ({ id, ...v }) => {
  if (id) {
    const [old] = await db().select().from(s.plans).where(eq(s.plans.id, id));
    if (!old) throw userError("This plan no longer exists.");
    await db().update(s.plans).set(v).where(eq(s.plans.id, id));
    auditNote({ entityId: id, target: v.nameEn, changes: changesBetween(old, v) });
  } else {
    const [p] = await db().insert(s.plans).values(v).returning({ id: s.plans.id });
    id = p.id;
    auditNote({ entityId: id, target: v.nameEn });
  }
  refreshPublicSite();
  refreshAdmin();
  return id;
}, { module: M, action: "plan_save" });

export const deletePlan = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const [p] = await db().select().from(s.plans).where(eq(s.plans.id, id));
  if (!p) throw userError("This plan no longer exists.");
  if ((await db().select({ id: s.subscriptions.id }).from(s.subscriptions).where(eq(s.subscriptions.planId, id)).limit(1)).length)
    throw userError("This plan has subscribers: hide it from the site instead of deleting it.");
  await db().delete(s.plans).where(eq(s.plans.id, id));
  auditNote({ entityId: id, target: p.nameEn });
  refreshPublicSite();
  refreshAdmin();
}, { module: M, action: "plan_delete" });

/* ── Subscriptions ── */

async function load(id: number) {
  const [x] = await db().select().from(s.subscriptions).where(eq(s.subscriptions.id, id));
  if (!x) throw userError("This subscription no longer exists.");
  return x;
}
const touch = (id: number, v: Partial<typeof s.subscriptions.$inferInsert>) => db().update(s.subscriptions).set({ ...v, updatedAt: new Date() }).where(eq(s.subscriptions.id, id));
function amountOf(input: string, currency: string) {
  if (!input.trim()) return null;
  const a = parseAmount(input, currency);
  if (a === null || a <= 0 || a > 2_000_000_000) throw userError(currency === "MGA" ? "Enter a valid amount (whole Ariary)." : "Enter a valid amount.");
  return a;
}

/** Add a subscriber by hand (e.g. agreed by message). Starts as a request, like one from the site. */
export const createSubscription = adminAction(z.object({
  planId: z.number().int(), clientName: z.string().trim().min(1, "Required").max(120), clientEmail: z.string().trim().email("Invalid email").max(200),
  company: z.string().trim().max(160), market: z.enum(["mg", "intl"]), locale: z.enum(["en", "fr"]),
}), async (v) => {
  const [plan] = await db().select().from(s.plans).where(eq(s.plans.id, v.planId));
  if (!plan) throw userError("This plan no longer exists.");
  const site = await getSetting("site");
  const { currency, amount } = planAmount(plan, v.market, site.currency);
  const [x] = await db().insert(s.subscriptions).values({ ...v, planName: v.locale === "fr" ? plan.nameFr || plan.nameEn : plan.nameEn, currency, amount, requestsPerMonth: plan.requestsPerMonth }).returning({ id: s.subscriptions.id });
  auditNote({ entityId: x.id, target: `${v.clientName} · ${plan.nameEn}` });
  refreshAdmin();
  return x.id;
}, { module: M, action: "create" });

/** Name, email, note and the monthly amount for the months to come (months already created keep theirs). */
export const updateSubscription = adminAction(z.object({
  id: z.number().int(), clientName: z.string().trim().min(1, "Required").max(120), clientEmail: z.string().trim().email("Invalid email").max(200),
  company: z.string().trim().max(160), note: z.string().trim().max(2000), amount: z.string().trim().max(30),
}), async ({ id, amount, ...v }) => {
  const old = await load(id);
  const a = amountOf(amount, old.currency);
  await touch(id, { ...v, amount: a });
  auditNote({ entityId: id, target: v.clientName, changes: changesBetween(old, { ...v, amount: a }, ["clientName", "clientEmail", "company", "note", "amount"]) });
  refreshAdmin();
}, { module: M, action: "update" });

/** Start the subscription: the first month begins on the chosen date. */
export const activateSubscription = adminAction(z.object({ id: z.number().int(), startOn: DATE, amount: z.string().trim().max(30) }), async ({ id, startOn, amount }) => {
  const x = await load(id);
  if (x.status !== "requested") throw userError("Only a new request can be activated.");
  const a = amountOf(amount, x.currency) ?? x.amount;
  if (a == null) throw userError("Enter the monthly price agreed with the client.");
  await touch(id, { status: "active", startedOn: startOn, amount: a });
  await startPeriods({ ...x, amount: a, startedOn: startOn }, startOn);
  auditNote({ entityId: id, target: `${x.clientName} · ${x.planName}`, changes: [{ field: "start", from: null, to: startOn }] });
  refreshAdmin();
}, { module: M, action: "activate" });

export const pauseSubscription = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const x = await load(id);
  if (x.status !== "active") throw userError("Only an active subscription can be paused.");
  await touch(id, { status: "paused" });
  await closeSubReminders(id);
  auditNote({ entityId: id, target: `${x.clientName} · ${x.planName}` });
  refreshAdmin();
}, { module: M, action: "sub_pause" });

/** Resume after a pause: a new month starts on the chosen date. */
export const resumeSubscription = adminAction(z.object({ id: z.number().int(), on: DATE }), async ({ id, on }) => {
  const x = await load(id);
  if (x.status !== "paused") throw userError("Only a paused subscription can be resumed.");
  const [last] = await db().select().from(s.subscriptionPeriods).where(eq(s.subscriptionPeriods.subscriptionId, id)).orderBy(s.subscriptionPeriods.endsOn).then((r) => r.slice(-1));
  if (last && on <= last.endsOn) throw userError("Choose a date after the end of the last month.");
  await touch(id, { status: "active" });
  await startPeriods({ ...x, status: "active" }, on);
  auditNote({ entityId: id, target: `${x.clientName} · ${x.planName}`, changes: [{ field: "resume", from: null, to: on }] });
  refreshAdmin();
}, { module: M, action: "sub_resume" });

export const cancelSubscription = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const x = await load(id);
  if (x.status === "cancelled") throw userError("This subscription is already cancelled.");
  await touch(id, { status: "cancelled", cancelledAt: new Date() });
  await closeSubReminders(id);
  auditNote({ entityId: id, target: `${x.clientName} · ${x.planName}`, changes: [{ field: "status", from: x.status, to: "cancelled" }] });
  refreshAdmin();
}, { module: M, action: "sub_cancel" });

/** Delete a request or a subscription without any recorded payment. */
export const deleteSubscription = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const x = await load(id);
  if ((await db().select({ id: s.subscriptionPeriods.id }).from(s.subscriptionPeriods).where(and(eq(s.subscriptionPeriods.subscriptionId, id), isNotNull(s.subscriptionPeriods.paymentId))).limit(1)).length)
    throw userError("Payments were recorded for this subscription: cancel it instead, so your revenue history stays complete.");
  await closeSubReminders(id, true);
  await db().delete(s.subscriptions).where(eq(s.subscriptions.id, id));
  auditNote({ entityId: id, target: `${x.clientName} · ${x.planName}` });
  refreshAdmin();
}, { module: M, action: "delete" });

/* ── Months ── */

async function period(id: number) {
  const [p] = await db().select().from(s.subscriptionPeriods).where(eq(s.subscriptionPeriods.id, id));
  if (!p) throw userError("This month no longer exists.");
  return p;
}

/** Record the payment of one month: it is added to Revenue (same table as every payment). */
export const recordPeriodPayment = adminAction(z.object({
  periodId: z.number().int(), paidOn: DATE, method: z.enum(Object.keys(METHODS) as [keyof typeof METHODS, ...(keyof typeof METHODS)[]]), note: z.string().trim().max(1000),
}), async ({ periodId, paidOn, method, note }) => {
  const p = await period(periodId);
  if (p.paymentId) throw userError("This month is already paid.");
  if (p.amount == null) throw userError("Set the monthly price of this subscription first.");
  if (paidOn > todayMg()) throw userError("The payment date can't be in the future.");
  const x = await load(p.subscriptionId);
  const label = `Subscription · ${x.planName} · ${p.startsOn}`;
  const payId = await db().transaction(async (tx) => {
    const [pay] = await tx.insert(s.payments).values({ client: x.clientName, label, amount: p.amount!, currency: p.currency, paidOn, method, note }).returning({ id: s.payments.id });
    await tx.update(s.subscriptionPeriods).set({ paymentId: pay.id }).where(eq(s.subscriptionPeriods.id, periodId));
    return pay.id;
  });
  await syncPeriodReminder(x, { ...p, paymentId: payId });
  auditNote({ entityId: periodId, target: `${x.clientName} · ${p.startsOn} · ${formatMinor(p.amount, p.currency, "en")}` });
  refreshAdmin();
}, { module: M, action: "period_payment" });

export const setRequestsUsed = adminAction(z.object({ periodId: z.number().int(), used: z.number().int().min(0).max(1000) }), async ({ periodId, used }) => {
  const p = await period(periodId);
  await db().update(s.subscriptionPeriods).set({ requestsUsed: used }).where(eq(s.subscriptionPeriods.id, periodId));
  auditNote({ entityId: periodId, target: p.startsOn, changes: [{ field: "requestsUsed", from: p.requestsUsed, to: used }] });
  refreshAdmin();
}, { module: M, action: "requests_used" });
