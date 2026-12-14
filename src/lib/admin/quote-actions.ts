"use server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { mailConfigured } from "@/lib/mail";
import { HOURLY_LIMIT, sendLogged, sentLastHour, varsForQuote } from "@/lib/email-templates";
import { renderTemplate } from "@/lib/email-templates-core";
import { factor, lineTotal, parseAmount, totals } from "@/lib/quote-core";
import { nextNumber, signQuoteToken } from "@/lib/quotes";
import { paidOnQuote } from "@/lib/revenue";
import { siteBase } from "@/lib/seo";
import { refreshAdmin } from "@/lib/revalidate";
import { adminAction, userError } from "./action";
import { auditNote, changesBetween } from "@/lib/audit";

const AUDIT = "quotes";
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

async function load(id: number) {
  const [q] = await db().select().from(s.quotes).where(eq(s.quotes.id, id));
  if (!q) throw userError("This quote no longer exists.");
  return q;
}

/** Creates a draft, from a request (client, language, currency and services with the prices it showed) or blank. */
export const createQuote = adminAction(z.object({ orderId: z.number().int().nullable() }), async ({ orderId }) => {
  const d = db();
  const settings = await getSetting("quotes");
  const valid = new Date(Date.now() + settings.validityDays * 86400_000);
  const [o] = orderId ? await d.select().from(s.orders).where(eq(s.orders.id, orderId)) : [];
  if (orderId && !o) throw userError("This request no longer exists.");
  const locale = o?.locale === "en" ? "en" : "fr";
  const currency = o?.currency ?? (await getSetting("site")).currency;
  const f = factor(currency);
  const lines = (o?.items ?? []).map((i, k) => {
    const unit = (i.priceMode === "quote" ? null : i.originalPrice ?? i.price) ?? 0; // "on quote" lines start at 0: you fill them in
    const l = { label: (locale === "fr" ? i.nameFr : i.nameEn) || i.nameEn || i.nameFr, details: "", quantity: 1, unitPrice: unit * f, discountPct: i.discountPct ?? 0, sort: k, serviceId: i.id };
    return { ...l, total: lineTotal(l) };
  });
  const tot = totals(lines, 0);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const number = await nextNumber();
      const id = await d.transaction(async (tx) => {
        const [q] = await tx.insert(s.quotes).values({
          number, orderId: o?.id ?? null, locale, currency, fx: o?.fx ?? null, clientName: o?.name ?? "", clientEmail: o?.email ?? "", clientCompany: o?.company ?? "",
          title: o?.categoryTitle && o.categoryTitle !== "Contact message" ? o.categoryTitle : "", intro: "",
          conditions: locale === "fr" ? settings.conditionsFr : settings.conditionsEn, validUntil: isoDay(valid), ...tot,
        }).returning({ id: s.quotes.id });
        if (lines.length) await tx.insert(s.quoteLines).values(lines.map((l) => ({ ...l, quoteId: q.id })));
        return q.id;
      });
      auditNote({ entityId: id, target: o ? `${number} · ${o.ref}` : number });
      refreshAdmin();
      return id;
    } catch (e) {
      if (!String((e as Error).message).includes("quotes_number_unique") || attempt === 2) throw e;
    }
  }
}, { module: AUDIT, action: "create" });

const line = z.object({
  label: z.string().trim().min(1, "Describe this line.").max(200),
  details: z.string().trim().max(1000),
  quantity: z.number().int().min(1, "At least 1.").max(9999),
  unitPrice: z.string().max(30),
  discountPct: z.number().int().min(0).max(100),
  serviceId: z.number().int().nullable(),
});

/** Saves a draft. Unit prices arrive as typed text and are parsed here; every total is computed here. */
export const saveQuote = adminAction(z.object({
  id: z.number().int(),
  clientName: z.string().trim().min(1, "Required.").max(160),
  clientEmail: z.string().trim().email("Enter a valid email.").max(200).or(z.literal("")),
  clientCompany: z.string().trim().max(160),
  locale: z.enum(["en", "fr"]),
  currency: z.string().regex(/^[A-Z]{3}$/),
  title: z.string().trim().max(200),
  intro: z.string().trim().max(3000),
  conditions: z.string().trim().max(5000),
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date."),
  discountPct: z.number().int().min(0).max(100),
  lines: z.array(line).min(1, "Add at least one line.").max(60),
}), async ({ id, lines, ...v }) => {
  const d = db();
  const old = await load(id);
  if (old.status !== "draft") throw userError("A sent quote can't be changed. Put it back to draft first (this cancels the link already sent).");
  const parsed = lines.map((l, i) => {
    const unit = parseAmount(l.unitPrice, v.currency);
    if (unit === null) throw userError(`Line ${i + 1}: enter a valid price${v.currency === "MGA" ? " (whole Ariary)" : ""}.`);
    const x = { ...l, unitPrice: unit, sort: i, quoteId: id };
    return { ...x, total: lineTotal(x) };
  });
  const tot = totals(parsed, v.discountPct);
  await d.transaction(async (tx) => {
    await tx.update(s.quotes).set({ ...v, ...tot, updatedAt: new Date() }).where(eq(s.quotes.id, id));
    await tx.delete(s.quoteLines).where(eq(s.quoteLines.quoteId, id));
    await tx.insert(s.quoteLines).values(parsed);
  });
  auditNote({ target: old.number, changes: changesBetween(old, { ...v, ...tot }, ["clientName", "clientEmail", "clientCompany", "locale", "currency", "title", "validUntil", "discountPct", "total"]) });
  refreshAdmin();
  return tot;
}, { module: AUDIT, action: "update" });

async function clientLink(q: typeof s.quotes.$inferSelect) {
  return `${await siteBase()}/api/quote?t=${await signQuoteToken(q)}`;
}

/** Marks a draft as sent without emailing it (e.g. you share the link on WhatsApp). Returns the private link. */
export const markQuoteSent = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const q = await load(id);
  if (q.status !== "draft") throw userError("This quote has already been sent.");
  if (q.total <= 0) throw userError("The quote total is 0. Check the prices first.");
  const [u] = await db().update(s.quotes).set({ status: "sent", sentAt: new Date(), updatedAt: new Date() }).where(eq(s.quotes.id, id)).returning();
  auditNote({ target: q.number });
  refreshAdmin();
  return clientLink(u);
}, { module: AUDIT, action: "mark_sent" });

/** The private link of a sent quote, to copy. */
export const getQuoteLink = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const q = await load(id);
  if (q.status === "draft") throw userError("Send the quote (or mark it as sent) to get its link.");
  return clientLink(q);
});

/** Emails the quote link to the client after review; the quote becomes "sent" only if the email left. */
export const sendQuote = adminAction(z.object({
  id: z.number().int(), templateId: z.number().int().nullable(),
  subject: z.string().trim().min(1, "Write the subject.").max(200), body: z.string().trim().min(1, "Write the email text.").max(10000),
}), async (m) => {
  if (!mailConfigured()) throw userError("Email sending is not configured yet (RESEND_API_KEY). Nothing was sent.");
  if ((await sentLastHour()) >= HOURLY_LIMIT) throw userError("Sending limit reached (30 emails per hour). Try again later.");
  const q = await load(m.id);
  if (!q.clientEmail) throw userError("Add the client's email first.");
  if (q.status === "accepted" || q.status === "refused") throw userError("This quote is already closed.");
  if (q.total <= 0) throw userError("The quote total is 0. Check the prices first.");
  const sentAt = q.sentAt ?? new Date();
  const link = await clientLink(q);
  const vars = await varsForQuote({ ...q, sentAt }, link, q.locale);
  const [t] = m.templateId ? await db().select().from(s.emailTemplates).where(eq(s.emailTemplates.id, m.templateId)) : [];
  const r = await sendLogged({
    to: q.clientEmail, subject: renderTemplate(m.subject, vars), body: renderTemplate(m.body, vars), locale: q.locale, kind: "quote",
    orderId: q.orderId, templateId: t?.id ?? null, templateName: t?.name ?? "",
  });
  if (r.status !== "sent") throw userError(`Resend refused the email: ${r.error ?? "unknown error"}`);
  await db().update(s.quotes).set({ status: "sent", sentAt, updatedAt: new Date() }).where(eq(s.quotes.id, q.id));
  if (q.orderId) await db().update(s.orders).set({ leadStatus: "in_discussion" }).where(and(eq(s.orders.id, q.orderId), inArray(s.orders.leadStatus, ["new", "contacted"])));
  auditNote({ target: q.number, changes: [{ field: "to", from: null, to: q.clientEmail }] });
  refreshAdmin();
}, { module: AUDIT, action: "send" });

/** Accepted / refused, as the client told you. */
export const setQuoteDecision = adminAction(z.object({ id: z.number().int(), status: z.enum(["accepted", "refused"]) }), async ({ id, status }) => {
  const q = await load(id);
  if (q.status === "draft") throw userError("Send the quote before recording the client's answer.");
  await db().update(s.quotes).set({ status, decidedAt: new Date(), updatedAt: new Date() }).where(eq(s.quotes.id, id));
  if (status === "accepted" && q.orderId) await db().update(s.orders).set({ leadStatus: "converted" }).where(eq(s.orders.id, q.orderId));
  auditNote({ target: q.number, changes: [{ field: "status", from: q.status, to: status }] });
  refreshAdmin();
}, { module: AUDIT, action: (i) => i.status === "accepted" ? "accept" : "refuse" });

/** Back to draft to change it: links already sent stop working. */
export const reopenQuote = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const q = await load(id);
  if (q.status === "draft") return;
  if ((await paidOnQuote(id)).n > 0) throw userError("Payments are recorded on this quote. Delete them in Revenue first.");
  await db().update(s.quotes).set({ status: "draft", sentAt: null, decidedAt: null, linkVersion: q.linkVersion + 1, updatedAt: new Date() }).where(eq(s.quotes.id, id));
  auditNote({ target: q.number, changes: [{ field: "status", from: q.status, to: "draft" }] });
  refreshAdmin();
}, { module: AUDIT, action: "reopen" });

export const deleteQuote = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const q = await load(id);
  if (q.status === "accepted") throw userError("An accepted quote is kept for your records.");
  if ((await paidOnQuote(id)).n > 0) throw userError("Payments are recorded on this quote. Delete them in Revenue first.");
  await db().delete(s.quotes).where(eq(s.quotes.id, id));
  auditNote({ target: q.number });
  refreshAdmin();
}, { module: AUDIT, action: "delete" });

export const saveQuoteSettings = adminAction(z.object({
  validityDays: z.number().int().min(1).max(365),
  conditionsEn: z.string().trim().max(5000), conditionsFr: z.string().trim().max(5000),
  issuerDetails: z.string().trim().max(1000), paymentDetails: z.string().trim().max(2000),
}), async (v) => {
  const old = await getSetting("quotes");
  await db().insert(s.settings).values({ key: "quotes", value: v, updatedAt: new Date() })
    .onConflictDoUpdate({ target: s.settings.key, set: { value: v, updatedAt: new Date() } });
  auditNote({ entityId: "quotes", target: "Quote settings", changes: changesBetween(old, v) });
  refreshAdmin();
}, { module: "settings", action: "update" });
