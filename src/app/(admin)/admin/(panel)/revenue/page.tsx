import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { getSetting } from "@/lib/data";
import { formatMinor } from "@/lib/quote-core";
import { METHODS, revenueData, todayMg, yearMg } from "@/lib/revenue";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { makeT } from "@/lib/admin/i18n";
import { Card, Empty, PageHead } from "@/components/admin/ui";
import { RevenueChart } from "./RevenueChart";
import { DeletePaymentButton, PaymentForm } from "./RevenueClient";

export default async function RevenuePage({ searchParams }: PageProps<"/admin/revenue">) {
  await requireAdminPage();
  const lang = await getAdminLang();
  const t = makeT(lang);
  const sp = await searchParams;
  const y = Number(sp.year);
  const year = Number.isInteger(y) && y >= 2000 && y <= yearMg() ? y : yearMg();
  const quoteParam = Number(sp.quote);
  const [data, site] = await Promise.all([revenueData(year), getSetting("site")]);
  const currencies = [...new Set([site.currency, "EUR", "MGA", ...data.per.map((p) => p.currency)])];
  const money = (n: number, c: string) => formatMinor(n, c, lang);
  const plural = (n: number, one: string, many: string) => (n === 1 ? t(one) : t(many, { n }));
  return (
    <>
      <PageHead title="Revenue" sub="Payments you record by hand, per currency. Ariary and euros are never added together or converted."
        actions={<a href={`/api/admin/revenue/export?year=${year}`} className="h-10 px-4 rounded-lg border border-[var(--line)] inline-flex items-center text-[14px] font-medium hover:border-[var(--accent)]" data-testid="revenue-export">{t("Export CSV")}</a>} />
      <nav className="flex flex-wrap gap-2 mb-4" aria-label={t("Year")} data-testid="revenue-years">
        {data.years.map((yy) => (
          <Link key={yy} href={`/admin/revenue?year=${yy}`} aria-current={yy === year ? "true" : undefined}
            className={`h-8 px-3 rounded-full border text-[13px] inline-flex items-center tabular-nums ${yy === year ? "border-[var(--accent)] bg-[var(--soft)] text-[var(--soft-ink)]" : "border-[var(--line)] text-[var(--muted)]"}`}>{yy}</Link>
        ))}
      </nav>

      {data.per.length === 0 ? (
        <Card className="mb-6"><Empty text="No payment recorded and no accepted quote yet. Totals appear here as soon as you record a payment." /></Card>
      ) : data.per.map((p) => (
        <Card key={p.currency} title={p.currency === "MGA" ? "Ariary (MGA)" : p.currency} className="mb-6">
          <div className="grid gap-3 grid-cols-1 md:grid-cols-3 mb-5" data-testid={`revenue-stats-${p.currency}`}>
            {[
              { label: t("Received in {year}", { year }), value: money(p.received, p.currency), sub: plural(data.payments.filter((x) => x.currency === p.currency).length, "1 payment", "{n} payments") },
              { label: t("Still due"), value: money(p.due, p.currency), sub: plural(p.dueCount, "1 accepted quote not fully paid", "{n} accepted quotes not fully paid") },
              { label: t("Quotes awaiting an answer"), value: money(p.awaiting, p.currency), sub: plural(p.awaitingCount, "1 sent quote", "{n} sent quotes") },
            ].map((x) => (
              <div key={x.label} className="rounded-xl border border-[var(--line)] px-4 py-3 md:p-4">
                <p className="text-[13px] font-medium text-[var(--muted)]">{x.label}</p>
                <p className="mt-1 text-[24px] font-semibold tracking-tight tabular-nums leading-tight break-words">{x.value}</p>
                <p className="mt-1 text-[12px] text-[var(--muted)]">{x.sub}</p>
              </div>
            ))}
          </div>
          {p.received > 0 ? <RevenueChart months={p.months} currency={p.currency} year={year} />
            : <p className="text-[14px] text-[var(--muted)]">{t("No payment received in {year} in this currency.", { year })}</p>}
        </Card>
      ))}

      <Card title="Accepted quotes not fully paid" className="mb-6">
        {data.due.length === 0 ? <Empty text="Nothing is waiting to be paid." /> : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-[14px] min-w-[600px]" data-testid="due-table">
              <thead><tr className="text-left text-[12px] text-[var(--muted)]">
                <th className="px-2 py-2 font-medium">{t("Quote")}</th><th className="px-2 py-2 font-medium">{t("Client")}</th>
                <th className="px-2 py-2 font-medium text-right">{t("Total")}</th><th className="px-2 py-2 font-medium text-right">{t("Paid")}</th>
                <th className="px-2 py-2 font-medium text-right">{t("Still due")}</th><th className="px-2 py-2" />
              </tr></thead>
              <tbody>
                {data.due.map((q) => (
                  <tr key={q.id} className="border-t border-[var(--line)]">
                    <td className="px-2 py-2.5"><Link className="font-medium underline underline-offset-4" href={`/admin/quotes/${q.id}`}>{q.number}</Link></td>
                    <td className="px-2 py-2.5">{q.clientName}{q.title && <span className="block text-[12px] text-[var(--muted)]">{q.title}</span>}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums whitespace-nowrap">{money(q.total, q.currency)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums whitespace-nowrap">{money(q.paid, q.currency)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums whitespace-nowrap font-semibold">{money(q.due, q.currency)}</td>
                    <td className="px-2 py-2.5 text-right"><Link className="admin-link text-[13px] font-medium whitespace-nowrap" href={`/admin/revenue?year=${year}&quote=${q.id}#record`}>{t("Record a payment")}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div id="record" className="scroll-mt-24">
        <Card title="Record a payment" className="mb-6">
          <PaymentForm key={quoteParam || 0} quotes={data.due.map((q) => ({ id: q.id, number: q.number, clientName: q.clientName, currency: q.currency, due: q.due }))}
            methods={METHODS} currencies={currencies} today={todayMg()} initialQuote={Number.isInteger(quoteParam) ? quoteParam : null} />
        </Card>
      </div>

      <Card title={t("Payments in {year}", { year })}>
        {data.payments.length === 0 ? <Empty text="No payment recorded for this year." /> : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-[14px] min-w-[640px]" data-testid="payments-table">
              <thead><tr className="text-left text-[12px] text-[var(--muted)]">
                <th className="px-2 py-2 font-medium">{t("Date")}</th><th className="px-2 py-2 font-medium">{t("Client")}</th>
                <th className="px-2 py-2 font-medium">{t("Reference")}</th><th className="px-2 py-2 font-medium">{t("Payment method")}</th>
                <th className="px-2 py-2 font-medium text-right">{t("Amount")}</th><th className="px-2 py-2" />
              </tr></thead>
              <tbody>
                {data.payments.map((p) => (
                  <tr key={p.id} className="border-t border-[var(--line)] align-top">
                    <td className="px-2 py-2.5 tabular-nums whitespace-nowrap">{new Date(`${p.paidOn}T12:00:00Z`).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { timeZone: "UTC" })}</td>
                    <td className="px-2 py-2.5">{p.client}</td>
                    <td className="px-2 py-2.5">
                      {p.quoteId ? <Link className="underline underline-offset-4" href={`/admin/quotes/${p.quoteId}`}>{p.label || p.quoteNumber}</Link> : p.label || "—"}
                      {p.note && <span className="block text-[12px] text-[var(--muted)] whitespace-pre-line">{p.note}</span>}
                    </td>
                    <td className="px-2 py-2.5">{t(METHODS[p.method as keyof typeof METHODS] ?? p.method)}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums whitespace-nowrap font-medium">{money(p.amount, p.currency)}</td>
                    <td className="px-2 py-2.5 text-right"><DeletePaymentButton id={p.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
