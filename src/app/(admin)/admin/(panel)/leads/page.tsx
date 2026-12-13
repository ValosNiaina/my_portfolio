import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { Card, PageHead } from "@/components/admin/ui";
import { LEAD_STATUSES, leadLabel } from "@/lib/leadStatus";
import { waLink } from "@/lib/format";
import { when } from "@/components/admin/visit";
import { LeadStatusSelect } from "./LeadStatusSelect";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { makeT } from "@/lib/admin/i18n";


export const dynamic = "force-dynamic";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdminPage();
  const ln = await getAdminLang();
  const t = makeT(ln);
  const st = (await searchParams).status;
  const filter = LEAD_STATUSES.includes(st as never) ? st! : null;
  const list = await db().select().from(s.orders)
    .where(filter ? eq(s.orders.leadStatus, filter) : undefined)
    .orderBy(desc(s.orders.createdAt)).limit(200);
  const tab = (v: string | null, label: string) => (
    <Link key={label} href={v ? `/admin/leads?status=${v}` : "/admin/leads"} aria-current={filter === v ? "true" : undefined}
      className={`h-9 inline-flex items-center rounded-lg px-3 text-[14px] ${filter === v ? "bg-[var(--soft)] text-[var(--soft-ink)] ring-1 ring-inset ring-[var(--accent)] font-medium" : "border border-[var(--line)] hover:border-[var(--accent)]"}`}>{label}</Link>
  );
  return (
    <>
      <PageHead title="Potential clients" sub="People who voluntarily sent their contact details through the order form." />
      <div className="flex flex-wrap gap-2 mb-6">{tab(null, t("All"))}{LEAD_STATUSES.map((x) => tab(x, t(leadLabel(x))))}</div>
      {list.length === 0 ? (
        <Card><p className="py-10 text-center text-[var(--muted)]">{filter ? t("No leads with status “{s}”.", { s: t(leadLabel(filter)) }) : t("No leads yet.")}</p></Card>
      ) : (
        <div className="grid gap-4">
          {list.map((o) => {
            const wa = o.phone ? waLink(o.phone) : "";
            return (
              <Card key={o.id}>
                <div className="grid gap-4 md:grid-cols-[1fr_200px] md:items-start">
                  <div className="min-w-0">
                    <Link href={`/admin/orders/${o.id}`} className="text-[18px] font-semibold tracking-tight hover:underline">{o.name}</Link>
                    <p className="text-[14px] text-[var(--muted)] break-words">
                      <a className="underline underline-offset-4" href={`mailto:${o.email}`}>{o.email}</a>
                      {o.phone && <> · {wa ? <a className="underline underline-offset-4" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp {o.phone}</a> : o.phone}</>}
                      {o.company && <> · {o.company}</>}
                    </p>
                    <p className="mt-3 text-[14px]"><span className="text-[var(--muted)]">{t("Interested in:")}</span> {o.categoryTitle}{o.items.length ? ` · ${o.items.map((i) => (ln === "fr" ? i.nameFr || i.nameEn : i.nameEn)).join(", ")}` : ""}</p>
                    <p className="mt-1 text-[14px] text-[var(--muted)] line-clamp-2">{o.description}</p>
                    <p className="mt-3 text-[12px] text-[var(--muted)]">
                      {t("Submitted")} {when(o.createdAt, ln)} · {o.visitorId ? t("activity history available") : t("no activity history")} · <Link className="underline" href={`/admin/orders/${o.id}`}>{t("View details")}</Link> · <Link className="underline" href={`/admin/orders/${o.id}#reply`}>{t("Reply with a template")}</Link>
                    </p>
                  </div>
                  <LeadStatusSelect id={o.id} status={o.leadStatus} compact />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
