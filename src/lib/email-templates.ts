import "server-only";
import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { siteBase } from "@/lib/seo";
import { deliver, type MailAttachment } from "@/lib/mail";
import { renderTemplate, textToHtml, type Vars } from "@/lib/email-templates-core";
import { formatMinor } from "@/lib/quote-core";

type Order = typeof s.orders.$inferSelect;

/** Values for one order, in the client's language. */
export async function varsForOrder(o: Pick<Order, "name" | "ref" | "items" | "categoryTitle" | "createdAt">, locale: string): Promise<Vars> {
  const [profile, base] = await Promise.all([getSetting("profile"), siteBase()]);
  const fr = locale === "fr";
  const services = o.items.length ? o.items.map((i) => `• ${(fr ? i.nameFr : i.nameEn) || i.nameEn || i.nameFr}`).join("\n") : o.categoryTitle;
  return {
    name: o.name, reference: o.ref, services,
    request_date: o.createdAt.toLocaleDateString(fr ? "fr-FR" : "en-GB", { timeZone: "Indian/Antananarivo", day: "numeric", month: "long", year: "numeric" }),
    my_name: profile.artistName, my_email: profile.email, website: `${base}/${fr ? "fr" : "en"}`,
    quote_number: "", quote_total: "", quote_link: "", valid_until: "",
    appointment: "", meeting_info: "", manage_link: "", project_title: "", review_link: "", plan_name: "", plan_price: "",
  };
}

/** Values for a quote email: the order's values (or the quote's client) plus the quote's number, total, link and date. */
export async function varsForQuote(q: typeof s.quotes.$inferSelect, link: string, locale: string): Promise<Vars> {
  const fr = locale === "fr";
  const [o] = q.orderId ? await db().select().from(s.orders).where(eq(s.orders.id, q.orderId)) : [];
  const base = await varsForOrder(o ?? { name: q.clientName, ref: q.number, items: [], categoryTitle: q.title, createdAt: q.createdAt }, locale);
  return {
    ...base, name: q.clientName,
    quote_number: q.number, quote_total: formatMinor(q.total, q.currency, fr ? "fr" : "en"), quote_link: link,
    valid_until: new Date(`${q.validUntil}T12:00:00+03:00`).toLocaleDateString(fr ? "fr-FR" : "en-GB", { timeZone: "Indian/Antananarivo", day: "numeric", month: "long", year: "numeric" }),
  };
}

/** Example values for the preview and the test email (clearly fake). */
export async function exampleVars(locale: string): Promise<Vars> {
  const fr = locale === "fr";
  const v = await varsForOrder({
    name: locale === "fr" ? "Prénom Nom (exemple)" : "First Last (example)", ref: "VN-EXAMPLE",
    items: [{ nameEn: "Example service", nameFr: "Service d'exemple" }] as Order["items"], categoryTitle: "", createdAt: new Date(),
  }, locale);
  return { ...v, quote_number: "D-0000-0000", quote_total: formatMinor(45000, "EUR", fr ? "fr" : "en"), quote_link: `${v.website.replace(/\/(en|fr)$/, "")}/api/quote?t=…`, valid_until: fr ? "31 décembre (exemple)" : "31 December (example)",
    appointment: fr ? "mardi 6 janvier, 10:00 (heure de Paris) · 12:00 à Madagascar (exemple)" : "Tuesday 6 January, 10:00 (Paris time) · 12:00 in Madagascar (example)",
    meeting_info: fr ? "(vos informations d'appel)" : "(your call details)", manage_link: `${v.website.replace(/\/(en|fr)$/, "")}/api/booking/manage?t=…`,
    project_title: fr ? "Identité visuelle (exemple)" : "Brand identity (example)", review_link: `${v.website.replace(/\/(en|fr)$/, "")}/review/…`,
    plan_name: fr ? "Formule Essentiel (exemple)" : "Essential plan (example)", plan_price: fr ? "150 000 Ar / mois (exemple)" : "€300 / month (example)" };
}

export function pickLang(t: { subjectEn: string; subjectFr: string; bodyEn: string; bodyFr: string }, locale: string) {
  const fr = { subject: t.subjectFr, body: t.bodyFr }, en = { subject: t.subjectEn, body: t.bodyEn };
  const want = locale === "fr" ? fr : en;
  const other = locale === "fr" ? en : fr;
  return want.subject && want.body ? { ...want, locale } : { ...other, locale: locale === "fr" ? "en" : "fr" };
}

/** Max emails the dashboard may send per hour (replies + tests); automatic confirmations are not counted. */
export const HOURLY_LIMIT = 30;
export async function sentLastHour() {
  const [r] = await db().select({ n: sql<number>`count(*)::int` }).from(s.emailLog)
    .where(and(gte(s.emailLog.createdAt, new Date(Date.now() - 3600_000)), inArray(s.emailLog.kind, ["reply", "test", "quote"])));
  return r.n;
}

/** Send one email (plain text + escaped HTML) and record it in email_log. */
export async function sendLogged(m: {
  to: string; subject: string; body: string; locale: string; kind: "reply" | "test" | "auto" | "quote" | "booking" | "review" | "subscription";
  orderId?: number | null; templateId?: number | null; templateName?: string; replyTo?: string; attachments?: MailAttachment[];
}) {
  const profile = await getSetting("profile");
  const r = await deliver({ to: m.to, subject: m.subject, text: m.body, html: textToHtml(m.body, profile.artistName), replyTo: m.replyTo ?? profile.email, attachments: m.attachments });
  const [row] = await db().insert(s.emailLog).values({
    toEmail: m.to, orderId: m.orderId ?? null, templateId: m.templateId ?? null, templateName: m.templateName ?? "", kind: m.kind,
    locale: m.locale, subject: m.subject, body: m.body, status: r.status, providerId: r.id ?? null, error: r.error ?? null,
  }).returning({ id: s.emailLog.id });
  return { ...r, logId: row.id };
}

/** Automatic confirmation to the client after an order, from the "order_received" template (if active). */
export async function sendOrderReceived(o: Order) {
  const [t] = await db().select().from(s.emailTemplates).where(and(eq(s.emailTemplates.key, "order_received"), eq(s.emailTemplates.active, true)));
  if (!t) return null;
  const lang = pickLang(t, o.locale);
  if (!lang.subject || !lang.body) return null;
  const vars = await varsForOrder(o, lang.locale);
  return sendLogged({ to: o.email, subject: renderTemplate(lang.subject, vars), body: renderTemplate(lang.body, vars), locale: lang.locale, kind: "auto", orderId: o.id, templateId: t.id, templateName: t.name });
}

/** Email history is kept 12 months. */
export async function purgeEmailLog() {
  await db().delete(s.emailLog).where(lt(s.emailLog.createdAt, new Date(Date.now() - 365 * 86400_000)));
}
