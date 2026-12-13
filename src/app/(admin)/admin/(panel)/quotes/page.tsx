import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { formatMinor } from "@/lib/quote-core";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { dateLocale, makeT } from "@/lib/admin/i18n";
import { Badge, Card, Empty, PageHead } from "@/components/admin/ui";
import { QUOTE_STATUS } from "./status";
import { NewQuoteButton, QuoteSettingsForm } from "./QuoteClient";

const FILTERS = ["", "draft", "sent", "accepted", "refused"] as const;

export default async function QuotesPage({ searchParams }: PageProps<"/admin/quotes">) {
  await requireAdminPage();
  const lang = await getAdminLang();
  const t = makeT(lang);
  const loc = dateLocale(lang);
  const sp = await searchParams;
  const filter = FILTERS.includes(sp.status as (typeof FILTERS)[number]) ? (sp.status as string) : "";
  const [rows, settings] = await Promise.all([
    db().select().from(s.quotes).where(filter ? eq(s.quotes.status, filter) : undefined).orderBy(desc(s.quotes.createdAt)).limit(200),
    getSetting("quotes"),
  ]);
  const day = (d: string) => new Date(`${d}T12:00:00+03:00`).toLocaleDateString(loc, { timeZone: "Indian/Antananarivo" });
  return (
    <>
      <PageHead title="Quotes" sub="Create a quote from a request (Orders → a request → Create a quote) or from scratch. The client receives a private link to the PDF." actions={<NewQuoteButton />} />
      <nav className="flex flex-wrap gap-2 mb-4" aria-label={t("Filter")} data-testid="quote-filters">
        {FILTERS.map((f) => (
          <Link key={f || "all"} href={f ? `/admin/quotes?status=${f}` : "/admin/quotes"} aria-current={filter === f ? "true" : undefined}
            className={`h-8 px-3 rounded-full border text-[13px] inline-flex items-center ${filter === f ? "border-[var(--accent)] bg-[var(--soft)] text-[var(--soft-ink)]" : "border-[var(--line)] text-[var(--muted)]"}`}>
            {t(f ? QUOTE_STATUS[f].label : "All")}
          </Link>
        ))}
      </nav>
      <Card>
        {rows.length === 0 ? <Empty text="No quotes yet." /> : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-[14px] min-w-[640px]" data-testid="quotes-table">
              <thead><tr className="text-left text-[12px] text-[var(--muted)]">
                <th className="px-2 py-2 font-medium">{t("Number")}</th><th className="px-2 py-2 font-medium">{t("Client")}</th>
                <th className="px-2 py-2 font-medium">{t("Status")}</th><th className="px-2 py-2 font-medium text-right">{t("Total")}</th>
                <th className="px-2 py-2 font-medium">{t("Valid until")}</th>
              </tr></thead>
              <tbody>
                {rows.map((q) => (
                  <tr key={q.id} className="border-t border-[var(--line)]">
                    <td className="px-2 py-2.5"><Link className="font-medium underline underline-offset-4" href={`/admin/quotes/${q.id}`}>{q.number}</Link></td>
                    <td className="px-2 py-2.5">{q.clientName || "—"}{q.title && <span className="block text-[12px] text-[var(--muted)]">{q.title}</span>}</td>
                    <td className="px-2 py-2.5"><Badge tone={QUOTE_STATUS[q.status]?.tone ?? "muted"}>{QUOTE_STATUS[q.status]?.label ?? q.status}</Badge></td>
                    <td className="px-2 py-2.5 text-right tabular-nums whitespace-nowrap">{formatMinor(q.total, q.currency, lang)}</td>
                    <td className="px-2 py-2.5 tabular-nums">{day(q.validUntil)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <QuoteSettingsForm initial={settings} />
    </>
  );
}
