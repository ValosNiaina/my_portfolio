"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { formatMinor, parseAmount } from "@/lib/quote-core";
import { METHODS, paidOnQuote, todayMg } from "@/lib/revenue";
import { refreshAdmin } from "@/lib/revalidate";
import { auditNote } from "@/lib/audit";
import { adminAction, userError } from "./action";

const AUDIT = "revenue";

/**
 * Records a payment you received. Linked to an accepted quote: the client, currency and
 * reference come from the quote, and the amount can't go over what is still due.
 */
export const recordPayment = adminAction(z.object({
  quoteId: z.number().int().nullable(),
  client: z.string().trim().max(160),
  label: z.string().trim().max(200),
  amount: z.string().trim().min(1, "Enter the amount.").max(30),
  currency: z.string().regex(/^[A-Z]{3}$/),
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date."),
  method: z.enum(Object.keys(METHODS) as [keyof typeof METHODS, ...(keyof typeof METHODS)[]]),
  note: z.string().trim().max(1000),
}), async (v) => {
  if (v.paidOn > todayMg()) throw userError("The payment date can't be in the future.");
  if (v.paidOn < "2000-01-01") throw userError("Use a valid date.");
  let row = { quoteId: null as number | null, orderId: null as number | null, client: v.client, label: v.label, currency: v.currency };
  if (v.quoteId) {
    const [q] = await db().select().from(s.quotes).where(eq(s.quotes.id, v.quoteId));
    if (!q) throw userError("This quote no longer exists.");
    if (q.status !== "accepted") throw userError("Payments are recorded on accepted quotes only.");
    row = { quoteId: q.id, orderId: q.orderId, client: q.clientName, label: v.label || q.number, currency: q.currency };
  } else if (!v.client) throw userError("Write the client's name.");
  const amount = parseAmount(v.amount, row.currency);
  if (amount === null || amount <= 0) throw userError(`Enter a valid amount${row.currency === "MGA" ? " (whole Ariary)" : ""}.`);
  if (amount > 2_000_000_000) throw userError("This amount is too large.");
  if (row.quoteId) {
    const [q] = await db().select({ total: s.quotes.total }).from(s.quotes).where(eq(s.quotes.id, row.quoteId));
    const { paid } = await paidOnQuote(row.quoteId);
    if (paid + amount > q.total) throw userError("This is more than what is still due on this quote.");
  }
  const [p] = await db().insert(s.payments).values({ ...row, amount, paidOn: v.paidOn, method: v.method, note: v.note }).returning({ id: s.payments.id });
  auditNote({ entityId: p.id, target: `${row.label || row.client} · ${formatMinor(amount, row.currency, "en")}` });
  refreshAdmin();
  return p.id;
}, { module: AUDIT, action: "record_payment" });

export const deletePayment = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const [p] = await db().delete(s.payments).where(eq(s.payments.id, id)).returning();
  if (!p) throw userError("This payment no longer exists.");
  auditNote({ target: `${p.label || p.client} · ${formatMinor(p.amount, p.currency, "en")} · ${p.paidOn}` });
  refreshAdmin();
}, { module: AUDIT, action: "delete_payment" });
