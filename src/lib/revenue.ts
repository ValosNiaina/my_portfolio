import { and, desc, eq, gte, lt, sql, sum } from "drizzle-orm";
import { db, schema as s } from "@/db";

/** Business dates follow Madagascar time. */
export const REVENUE_TZ = "Indian/Antananarivo";
export const todayMg = () => new Date().toLocaleDateString("en-CA", { timeZone: REVENUE_TZ });
export const yearMg = () => Number(todayMg().slice(0, 4));

export const METHODS = {
  bank_transfer: "Bank transfer",
  mobile_money: "Mobile Money",
  cash: "Cash",
  paypal: "PayPal",
  card: "Card",
  other: "Other",
} as const;
export type PaymentMethod = keyof typeof METHODS;

const yearRange = (y: number) => and(gte(s.payments.paidOn, `${y}-01-01`), lt(s.payments.paidOn, `${y + 1}-01-01`));

/** Received per currency for one year (payments recorded by hand; currencies are never mixed). */
export async function receivedByCurrency(year: number) {
  const r = await db().select({ currency: s.payments.currency, total: sum(s.payments.amount), n: sql<number>`count(*)::int` })
    .from(s.payments).where(yearRange(year)).groupBy(s.payments.currency).orderBy(s.payments.currency);
  return r.map((x) => ({ currency: x.currency, total: Number(x.total ?? 0), n: x.n }));
}

/** Accepted quotes with what was paid on each, and what is still due (> 0 only). */
export async function quotesDue() {
  const rows = await db().select({
    id: s.quotes.id, number: s.quotes.number, clientName: s.quotes.clientName, title: s.quotes.title, currency: s.quotes.currency,
    total: s.quotes.total, decidedAt: s.quotes.decidedAt, orderId: s.quotes.orderId,
    paid: sql<number>`coalesce((select sum(p.amount) from payments p where p.quote_id = "quotes"."id"), 0)::int`,
  }).from(s.quotes).where(eq(s.quotes.status, "accepted")).orderBy(desc(s.quotes.decidedAt));
  return rows.map((r) => ({ ...r, due: r.total - r.paid })).filter((r) => r.due > 0);
}

export async function paidOnQuote(quoteId: number) {
  const [r] = await db().select({ paid: sum(s.payments.amount), n: sql<number>`count(*)::int` }).from(s.payments).where(eq(s.payments.quoteId, quoteId));
  return { paid: Number(r?.paid ?? 0), n: r?.n ?? 0 };
}

export async function revenueData(year: number) {
  const d = db();
  const [monthly, payments, due, awaiting, years] = await Promise.all([
    d.select({ currency: s.payments.currency, month: sql<number>`extract(month from ${s.payments.paidOn})::int`, total: sum(s.payments.amount) })
      .from(s.payments).where(yearRange(year)).groupBy(s.payments.currency, sql`2`),
    d.select({ p: s.payments, quoteNumber: s.quotes.number }).from(s.payments).leftJoin(s.quotes, eq(s.quotes.id, s.payments.quoteId))
      .where(yearRange(year)).orderBy(desc(s.payments.paidOn), desc(s.payments.id)),
    quotesDue(),
    d.select({ currency: s.quotes.currency, total: sum(s.quotes.total), n: sql<number>`count(*)::int` }).from(s.quotes)
      .where(eq(s.quotes.status, "sent")).groupBy(s.quotes.currency),
    d.selectDistinct({ y: sql<number>`extract(year from ${s.payments.paidOn})::int` }).from(s.payments),
  ]);
  const currencies = [...new Set([...monthly.map((m) => m.currency), ...due.map((q) => q.currency), ...awaiting.map((a) => a.currency)])].sort();
  const per = currencies.map((currency) => {
    const months = Array.from({ length: 12 }, (_, i) => Number(monthly.find((m) => m.currency === currency && m.month === i + 1)?.total ?? 0));
    const dueRows = due.filter((q) => q.currency === currency);
    const aw = awaiting.find((a) => a.currency === currency);
    return {
      currency, months, received: months.reduce((a, b) => a + b, 0),
      due: dueRows.reduce((a, q) => a + q.due, 0), dueCount: dueRows.length,
      awaiting: Number(aw?.total ?? 0), awaitingCount: aw?.n ?? 0,
    };
  });
  const yearList = [...new Set([yearMg(), year, ...years.map((y) => y.y)])].sort((a, b) => b - a);
  return { per, payments: payments.map((r) => ({ ...r.p, quoteNumber: r.quoteNumber })), due, years: yearList };
}
