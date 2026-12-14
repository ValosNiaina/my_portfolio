import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { mailConfigured } from "@/lib/mail";
import { varsForQuote } from "@/lib/email-templates";
import { quoteLines, signQuoteToken } from "@/lib/quotes";
import { siteBase } from "@/lib/seo";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { makeT } from "@/lib/admin/i18n";
import { Card, PageHead } from "@/components/admin/ui";
import { formatMinor } from "@/lib/quote-core";
import { METHODS } from "@/lib/revenue";
import { QuoteEditor } from "./QuoteEditor";
import { AddReminder, ReminderList } from "@/components/admin/Reminders";
import { addDays, remindersFor } from "@/lib/reminders";
import { todayMg } from "@/lib/revenue";
import { EmailLogTable } from "../../email-templates/EmailLogTable";

export default async function QuotePage({ params }: PageProps<"/admin/quotes/[id]">) {
  await requireAdminPage();
  const lang = await getAdminLang();
  const t = makeT(lang);
  const id = Number((await params).id);
  const [q] = Number.isInteger(id) ? await db().select().from(s.quotes).where(eq(s.quotes.id, id)) : [];
  if (!q) notFound();
  const [lines, order, tpl, base] = await Promise.all([
    quoteLines(q.id),
    q.orderId ? db().select({ id: s.orders.id, ref: s.orders.ref, name: s.orders.name }).from(s.orders).where(eq(s.orders.id, q.orderId)).then((r) => r[0] ?? null) : null,
    db().select().from(s.emailTemplates).where(and(eq(s.emailTemplates.key, "quote_sent"))).then((r) => r[0] ?? null),
    siteBase(),
  ]);
  const link = `${base}/api/quote?t=${await signQuoteToken(q)}`;
  const vars = await varsForQuote(q, link, q.locale);
  const emails = q.orderId
    ? await db().select().from(s.emailLog).where(and(eq(s.emailLog.orderId, q.orderId), eq(s.emailLog.kind, "quote"))).orderBy(desc(s.emailLog.createdAt)).limit(20)
    : await db().select().from(s.emailLog).where(and(eq(s.emailLog.toEmail, q.clientEmail || "-"), eq(s.emailLog.kind, "quote"))).orderBy(desc(s.emailLog.createdAt)).limit(20);
  const paid = await db().select().from(s.payments).where(eq(s.payments.quoteId, q.id)).orderBy(asc(s.payments.paidOn));
  const reminders = await remindersFor({ quoteId: q.id });
  const paidSum = paid.reduce((a, p) => a + p.amount, 0);
  const templates = await db().select().from(s.emailTemplates).where(eq(s.emailTemplates.active, true)).orderBy(asc(s.emailTemplates.sort));
  return (
    <>
      <Link href="/admin/quotes" className="text-[14px] text-[var(--muted)] hover:text-[var(--ink)]">← {t("Quotes")}</Link>
      <PageHead title={`${t("Quote")} ${q.number}`} sub={order ? `${t("For request")} ${order.ref} · ${order.name}` : t("Quote without a request")} />
      {q.fx && (
        <p className="-mt-5 mb-6 text-[13px] text-[var(--muted)]" data-testid="quote-fx">
          {t("The request showed prices in {cur}, converted from {base} at 1 {base} = {rate} {cur} (rate of {date}). The rate is kept as it was then.", { cur: q.fx.currency, base: q.fx.baseCurrency, rate: String(q.fx.rate), date: q.fx.rateDate })}
        </p>
      )}
      {order && <p className="-mt-6 mb-6 text-[14px]"><Link className="underline underline-offset-4" href={`/admin/orders/${order.id}`}>{t("Open the request")}</Link></p>}
      <QuoteEditor
        quote={{
          id: q.id, number: q.number, status: q.status, locale: q.locale === "en" ? "en" : "fr", currency: q.currency, clientName: q.clientName, clientEmail: q.clientEmail,
          clientCompany: q.clientCompany, title: q.title, intro: q.intro, conditions: q.conditions, validUntil: q.validUntil, discountPct: q.discountPct,
          subtotal: q.subtotal, discount: q.discount, total: q.total, sentAt: q.sentAt?.toISOString() ?? null,
        }}
        lines={lines.map((l) => ({ label: l.label, details: l.details, quantity: l.quantity, unitPrice: l.unitPrice, discountPct: l.discountPct, serviceId: l.serviceId }))}
        mail={{ configured: mailConfigured(), vars, templates: templates.filter((x) => x.key === "quote_sent" || /\{(quote_|lien_devis|numéro_devis|total_devis)/.test(x.bodyEn + x.bodyFr)).map((x) => ({ id: x.id, name: x.name, subjectEn: x.subjectEn, subjectFr: x.subjectFr, bodyEn: x.bodyEn, bodyFr: x.bodyFr })), defaultTemplateId: tpl?.active ? tpl.id : null }}
      />
      {(q.status === "accepted" || paid.length > 0) && (
        <Card title="Payments" className="mt-6">
          <div data-testid="quote-payments">
            <p className="flex flex-wrap gap-x-6 gap-y-1 text-[15px]">
              <span>{t("Paid:")} <b className="tabular-nums">{formatMinor(paidSum, q.currency, lang)}</b></span>
              <span>{t("Still due:")} <b className="tabular-nums">{formatMinor(Math.max(0, q.total - paidSum), q.currency, lang)}</b></span>
            </p>
            {paid.length > 0 && (
              <ul className="mt-3 divide-y divide-[var(--line)] text-[14px]">
                {paid.map((p) => <li key={p.id} className="flex justify-between gap-3 py-2"><span>{p.paidOn} · {t(METHODS[p.method as keyof typeof METHODS] ?? p.method)}</span><b className="tabular-nums">{formatMinor(p.amount, p.currency, lang)}</b></li>)}
              </ul>
            )}
            {q.status === "accepted" && q.total > paidSum && (
              <p className="mt-3"><Link className="admin-link font-medium" href={`/admin/revenue?quote=${q.id}#record`}>{t("Record a payment")} →</Link></p>
            )}
          </div>
        </Card>
      )}
      <div className="mt-6 max-w-[720px]">
          <Card title="Reminders">
            <div className="grid gap-3" data-testid="target-reminders">
              {reminders.length > 0 && <ReminderList rows={reminders.map((r) => ({ ...r, doneAt: r.doneAt?.toISOString() ?? null }))} today={todayMg()} showTarget={false} testid="target-reminder-list" />}
              <AddReminder quoteId={q.id} defaultDate={addDays(todayMg(), 3)} compact />
            </div>
          </Card>
      </div>
      {emails.length > 0 && <EmailLogTable title="Emails sent for this quote" rows={emails.map((l) => ({ id: l.id, at: l.createdAt.toISOString(), to: l.toEmail, subject: l.subject, template: l.templateName, kind: l.kind, status: l.status, error: l.error, orderId: null }))} />}
    </>
  );
}
