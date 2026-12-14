import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { formatMoney, waLink } from "@/lib/format";
import { Badge, Card, PageHead } from "@/components/admin/ui";
import { OrderControls } from "./OrderControls";
import { LeadStatusSelect } from "../../leads/LeadStatusSelect";
import { historyFor, summarize } from "@/lib/analytics/activity";
import { duration, pagePath, place, sourceText, when } from "@/components/admin/visit";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { dateLocale, makeT } from "@/lib/admin/i18n";
import { markOrderNotificationsRead } from "@/lib/notifications";
import { varsForOrder } from "@/lib/email-templates";
import { mailConfigured } from "@/lib/mail";
import { ReplyComposer } from "./ReplyComposer";
import { AddReminder, ReminderList } from "@/components/admin/Reminders";
import { addDays, remindersFor } from "@/lib/reminders";
import { todayMg } from "@/lib/revenue";
import { EmailLogTable } from "../../email-templates/EmailLogTable";
import { NewQuoteButton } from "../../quotes/QuoteClient";
import { QUOTE_STATUS } from "../../quotes/status";
import { formatMinor } from "@/lib/quote-core";

export default async function OrderDetail({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdminPage();
  const lang = await getAdminLang();
  const t = makeT(lang);
  const loc = dateLocale(lang);
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const o = await db().query.orders.findFirst({ where: eq(s.orders.id, id) });
  if (!o) notFound();
  await markOrderNotificationsRead(o.id); // opening the order = its notifications are read
  const money = (n: number) => formatMoney(n, o.currency, lang); // the currency the client saw when ordering
  const wa = o.phone ? waLink(o.phone) : "";
  const history = o.visitorId ? await historyFor(o.visitorId) : null;
  const sum = history ? summarize(history.views, history.events) : null;
  const timeline = history ? [
    ...history.views.map((v) => ({ ts: v.ts, text: t("Viewed {page}", { page: pagePath(v.path) }), sub: v.engagedMs ? duration(v.engagedMs) : "" })),
    ...history.events.map((e) => ({ ts: e.ts, text: t(e.type === "click" ? "Clicked {label}" : "Interested in {label}", { label: e.label }), sub: "" })),
    { ts: o.createdAt.toISOString(), text: t("Submitted this request"), sub: "" },
  ].sort((a, b) => +new Date(a.ts) - +new Date(b.ts)) : [];
  const firstVisit = history?.views[0];
  const quotes = await db().select().from(s.quotes).where(eq(s.quotes.orderId, o.id)).orderBy(asc(s.quotes.id));
  const reminders = await remindersFor({ orderId: o.id });
  const [templates, varsEn, varsFr, emails] = await Promise.all([
    db().select().from(s.emailTemplates).where(eq(s.emailTemplates.active, true)).orderBy(asc(s.emailTemplates.sort), asc(s.emailTemplates.id)),
    varsForOrder(o, "en"), varsForOrder(o, "fr"),
    db().select().from(s.emailLog).where(eq(s.emailLog.orderId, o.id)).orderBy(desc(s.emailLog.createdAt)).limit(20),
  ]);
  const row = (k: string, v: React.ReactNode) => (
    <div className="grid sm:grid-cols-[180px_1fr] gap-1 py-3 border-b border-[var(--line)] last:border-0">
      <dt className="text-[13px] text-[var(--muted)]">{t(k)}</dt><dd className="break-words whitespace-pre-wrap">{v || "—"}</dd>
    </div>
  );
  return (
    <>
      <Link href="/admin/orders" className="text-[14px] text-[var(--muted)] hover:text-[var(--ink)]">← {t("Orders")}</Link>
      <PageHead title={o.name} sub={`${o.ref} · ${t("received")} ${o.createdAt.toLocaleString(loc, { timeZone: "Indian/Antananarivo" })} · ${o.locale.toUpperCase()}`} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 grid gap-6 content-start">
          <Card title="Request">
            <dl>
              {row("Category", o.categoryTitle)}
              {o.items.length > 0 && row("Services", (
                <ul>{o.items.map((i) => <li key={i.id}>{lang === "fr" ? i.nameFr || i.nameEn : i.nameEn} <span className="text-[var(--muted)]">· {i.price != null && i.priceMode !== "quote" ? `${i.priceMode === "from" ? t("from") + " " : ""}${money(i.price)}` : t("on quote")}</span>
                  {i.basePrice != null && i.baseCurrency && <span className="text-[13px] text-[var(--muted)]" data-base-price> ({formatMoney(i.basePrice, i.baseCurrency, lang)})</span>}
                  {i.promotionId != null && i.originalPrice != null && (
                    <span className="text-[13px] text-[var(--muted)]"> · <del>{money(i.originalPrice)}</del> −{i.discountPct}% · {i.promotionName}</span>
                  )}</li>)}</ul>
              ))}
              {o.total != null && row("Estimated total", money(o.total))}
              {row("Prices shown", o.pricesShown ? `${t(o.market === "mg" ? "Madagascar" : "International")} (${o.currency === "MGA" ? "Ar" : o.currency})` : t("Hidden (quote request)"))}
              {o.fx && row("Exchange rate", (
                <span data-testid="order-fx">{t("1 {base} = {rate} {cur} · rate of {date} ({provider}) · converted {at}", {
                  base: o.fx.baseCurrency, rate: String(o.fx.rate), cur: o.fx.currency, date: o.fx.rateDate, provider: o.fx.provider === "ecb" ? "ECB" : "Frankfurter",
                  at: new Date(o.fx.convertedAt).toLocaleString(loc, { timeZone: "Indian/Antananarivo" }),
                })}{o.fx.baseTotal != null ? ` · ${t("before conversion: {amount}", { amount: formatMoney(o.fx.baseTotal, o.fx.baseCurrency, lang) })}` : ""}</span>
              ))}
              {row("Description", o.description)}
              {row("Specifications", o.specifications)}
              {row("Deadline", o.deadline)}
              {row("Budget", o.budget)}
            </dl>
          </Card>
          <Card title="Reply by email">
            <ReplyComposer orderId={o.id} to={o.email} clientLang={o.locale === "fr" ? "fr" : "en"} configured={mailConfigured()} vars={{ en: varsEn, fr: varsFr }}
              templates={templates.map((x) => ({ id: x.id, name: x.name, subjectEn: x.subjectEn, subjectFr: x.subjectFr, bodyEn: x.bodyEn, bodyFr: x.bodyFr }))} />
            {emails.length > 0 && <EmailLogTable title="Emails sent for this request" rows={emails.map((l) => ({ id: l.id, at: l.createdAt.toISOString(), to: l.toEmail, subject: l.subject, template: l.templateName, kind: l.kind, status: l.status, error: l.error, orderId: null }))} />}
          </Card>
          <Card title="Activity before this request">
            {!history || (history.views.length === 0 && history.events.length === 0) ? (
              <p className="text-[14px] text-[var(--muted)]">{t("No activity history: this visitor did not accept analytics (or it was deleted). Only the form content is available.")}</p>
            ) : (
              <>
                <dl className="mb-6">
                  {firstVisit && row("First visit", `${when(firstVisit.ts, lang)} · ${sourceText(firstVisit.source, firstVisit.referrer, lang)} · ${place(firstVisit.country, firstVisit.city, lang)} · ${t(firstVisit.device)}`)}
                  {row("Projects viewed", sum!.projects.join(", "))}
                  {row("Services viewed", sum!.services.join(", "))}
                  {row("Buttons clicked", sum!.ctas.join(", "))}
                  {row("Pages", t("{n} page views · {m} different pages", { n: history.views.length, m: sum!.pages.length }))}
                </dl>
                <ol className="grid gap-2 text-[14px] max-h-[420px] overflow-auto pr-2">
                  {timeline.map((x, i) => (
                    <li key={i} className="grid grid-cols-[120px_1fr] gap-3">
                      <span className="text-[var(--muted)] tabular-nums">{when(x.ts, lang)}</span>
                      <span>{x.text}{x.sub && <span className="text-[var(--muted)]"> · {x.sub}</span>}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </Card>
        </div>
        <div className="grid gap-6 content-start">
          <Card title="Customer">
            <dl>
              {row("Name", o.name)}
              {row("Email", <a className="underline underline-offset-4" href={`mailto:${o.email}?subject=${encodeURIComponent(`Re: ${o.ref}`)}`}>{o.email}</a>)}
              {row("Phone", o.phone && (wa ? <a className="underline underline-offset-4" href={wa} target="_blank" rel="noopener noreferrer">{o.phone} (WhatsApp ↗)</a> : o.phone))}
              {row("Company", o.company)}
              {row("Email notification", o.emailSent ? t("Sent") : t("Not sent (check email settings)"))}
              {row("Submitted", o.createdAt.toLocaleString(loc, { timeZone: "Indian/Antananarivo" }))}
            </dl>
          </Card>
          <Card title="Quotes">
            <div className="grid gap-3" data-testid="order-quotes">
              {quotes.length === 0 ? <p className="text-[14px] text-[var(--muted)]">{t("No quote for this request yet.")}</p> : (
                <ul className="grid gap-2">
                  {quotes.map((q) => (
                    <li key={q.id} className="flex flex-wrap items-center gap-2 text-[14px]">
                      <Link className="font-medium underline underline-offset-4" href={`/admin/quotes/${q.id}`}>{q.number}</Link>
                      <Badge tone={QUOTE_STATUS[q.status]?.tone ?? "muted"}>{QUOTE_STATUS[q.status]?.label ?? q.status}</Badge>
                      <span className="ml-auto tabular-nums">{formatMinor(q.total, q.currency, lang)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div><NewQuoteButton orderId={o.id} label={t("Create a quote")} /></div>
            </div>
          </Card>
          <Card title="Reminders">
            <div className="grid gap-3" data-testid="target-reminders">
              {reminders.length > 0 && <ReminderList rows={reminders.map((r) => ({ ...r, doneAt: r.doneAt?.toISOString() ?? null }))} today={todayMg()} showTarget={false} testid="target-reminder-list" />}
              <AddReminder orderId={o.id} defaultDate={addDays(todayMg(), 3)} compact />
            </div>
          </Card>
          <Card title="Lead status"><LeadStatusSelect id={o.id} status={o.leadStatus} /></Card>
          <Card title="Order status"><OrderControls id={o.id} status={o.status} /></Card>
        </div>
      </div>
    </>
  );
}
