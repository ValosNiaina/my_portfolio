import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { Badge, Card, PageHead } from "@/components/admin/ui";
import { eventsFor, leadsByVid, recentSessions } from "@/lib/analytics/activity";
import { duration, lang, pagePath, place, sourceText, when } from "@/components/admin/visit";
import { DeleteAll, DeleteVisitor } from "./ActivityControls";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { dateLocale, makeT } from "@/lib/admin/i18n";


export const dynamic = "force-dynamic";
const PER_PAGE = 25;
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000);

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ page?: string; days?: string }> }) {
  await requireAdminPage();
  const ln = await getAdminLang();
  const t = makeT(ln);
  const sp = await searchParams;
  const days = [1, 7, 30, 90].includes(Number(sp.days)) ? Number(sp.days) : 7;
  const page = Math.max(1, Number(sp.page) || 1);
  const { list, total } = await recentSessions(days, PER_PAGE, (page - 1) * PER_PAGE);
  const vids = [...new Set(list.map((v) => v.vid).filter(Boolean) as string[])];
  const [events, leads] = await Promise.all([eventsFor(vids, daysAgo(days)), leadsByVid(vids)]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const q = (o: { page?: number; days?: number }) => `/admin/activity?days=${o.days ?? days}&page=${o.page ?? 1}`;

  return (
    <>
      <PageHead title="Visitor activity" sub="Recent visits, page by page. Clicks and service interest appear only for visitors who accepted analytics." actions={<DeleteAll />} />
      <div className="flex flex-wrap items-center gap-2 mb-6" role="group" aria-label={t("Period")}>
        {[1, 7, 30, 90].map((d) => (
          <Link key={d} href={q({ days: d })} aria-current={d === days ? "true" : undefined}
            className={`h-9 inline-flex items-center rounded-lg px-3 text-[14px] ${d === days ? "bg-[var(--soft)] text-[var(--soft-ink)] ring-1 ring-inset ring-[var(--accent)] font-medium" : "border border-[var(--line)] hover:border-[var(--accent)]"}`}>
            {d === 1 ? t("Last 24 hours") : t("Last {n} days", { n: d })}
          </Link>
        ))}
        <span className="ml-auto text-[13px] text-[var(--muted)]">{t(total === 1 ? "{n} session" : "{n} sessions", { n: total })}</span>
      </div>

      {list.length === 0 ? (
        <Card><p className="py-10 text-center text-[var(--muted)]">{t("No visits recorded in this period yet.")}</p></Card>
      ) : (
        <div className="grid gap-4">
          {list.map((v) => {
            const end = new Date(v.lastSeen).getTime();
            const ev = v.vid ? events.filter((e) => e.vid === v.vid && +new Date(e.ts) >= +new Date(v.start) - 1000 && +new Date(e.ts) <= end + 60_000) : [];
            const lead = v.vid ? leads.find((l) => l.visitorId === v.vid) : null;
            return (
              <Card key={v.key}>
                <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                  <div>
                    <p className="font-medium">{when(v.start, ln)} <span className="text-[var(--muted)] font-normal">· {duration(Math.max(0, end - +new Date(v.start)))} · {t(v.views === 1 ? "{n} page" : "{n} pages", { n: v.views })}</span></p>
                    <p className="text-[13px] text-[var(--muted)]">{place(v.country, v.city, ln)} · <span className="capitalize">{t(v.device)}</span> · {v.browser} · {sourceText(v.source, v.referrer, ln)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {v.vid ? <Badge tone="info">Accepted analytics</Badge> : <Badge>Anonymous</Badge>}
                    {lead && <Link href={`/admin/orders/${lead.id}`}><Badge tone="ok">{t("Lead")}: {lead.name}</Badge></Link>}
                    <DeleteVisitor visitor={v.visitor} vid={v.vid} />
                  </div>
                </div>
                <ol className="flex flex-wrap gap-1.5 text-[13px]">
                  {v.pages.map((p, i) => (
                    <li key={i} className="flex items-center gap-1.5">
                      {i > 0 && <span className="text-[var(--muted)]" aria-hidden>→</span>}
                      <span className="rounded-md border border-[var(--line)] px-2 py-0.5"><span className="text-[var(--muted)] mr-1">{lang(p)}</span>{pagePath(p)}</span>
                    </li>
                  ))}
                </ol>
                {ev.length > 0 && (
                  <ul className="mt-3 grid gap-1 text-[13px]">
                    {ev.map((e, i) => (
                      <li key={i}><span className="text-[var(--muted)]">{new Date(e.ts).toLocaleTimeString(dateLocale(ln), { hour: "2-digit", minute: "2-digit", timeZone: "Indian/Antananarivo" })}</span> · {e.type === "click" ? t("Clicked") : t("Interested in")} <b className="font-medium">{e.label}</b></li>
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-between mt-6 text-[14px]">
          {page > 1 ? <Link className="underline" href={q({ page: page - 1 })}>← {t("Newer")}</Link> : <span />}
          <span className="text-[var(--muted)]">{t("Page {p} of {n}", { p: page, n: pages })}</span>
          {page < pages ? <Link className="underline" href={q({ page: page + 1 })}>{t("Older")} →</Link> : <span />}
        </div>
      )}
      <p className="mt-8 text-[13px] text-[var(--muted)]">{t("Times are shown in Madagascar time. Visit data is deleted automatically after about 13 months.")}</p>
    </>
  );
}
