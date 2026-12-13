import Link from "next/link";
import { and, count, countDistinct, desc, eq, inArray, isNotNull, sql, sum } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { Badge, Card, PageHead } from "@/components/admin/ui";
import { statusTone, statusLabel } from "@/components/admin/orderStatus";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { dateLocale, makeT } from "@/lib/admin/i18n";
import { report } from "@/lib/analytics/report";
import { formatMoney } from "@/lib/format";
import { Icon, type IconName } from "@/components/admin/icons";
import { OverviewChart } from "./OverviewChart";

const TZ = "Indian/Antananarivo";

export default async function Overview() {
  await requireAdminPage();
  const lang = await getAdminLang();
  const t = makeT(lang);
  const loc = dateLocale(lang);
  const d = db();
  const c = async (q: Promise<{ n: number }[]>) => (await q)[0].n;
  const to = new Date();
  const from = new Date(to.getTime() - 30 * 86400_000);
  const [published, drafts, clients, newLeads, pending, revenue, recent, availability, traffic] = await Promise.all([
    c(d.select({ n: count() }).from(s.projects).where(eq(s.projects.status, "published"))),
    c(d.select({ n: count() }).from(s.projects).where(eq(s.projects.status, "draft"))),
    // a client = a person (email) with at least one request marked "converted" in Potential clients
    c(d.select({ n: countDistinct(sql`lower(${s.orders.email})`) }).from(s.orders).where(eq(s.orders.leadStatus, "converted"))),
    c(d.select({ n: count() }).from(s.orders).where(eq(s.orders.leadStatus, "new"))),
    c(d.select({ n: count() }).from(s.orders).where(inArray(s.orders.status, ["new", "in_progress"]))),
    // estimated totals of completed orders, per currency (payments are not tracked yet)
    d.select({ currency: s.orders.currency, sum: sum(s.orders.total), n: count() }).from(s.orders)
      .where(and(eq(s.orders.status, "completed"), isNotNull(s.orders.total))).groupBy(s.orders.currency),
    d.select().from(s.orders).orderBy(desc(s.orders.createdAt)).limit(6),
    getSetting("availability"),
    report(from, to, TZ, "day").catch(() => null),
  ]);
  const money = revenue.filter((r) => Number(r.sum) > 0).map((r) => formatMoney(Number(r.sum), r.currency, lang));
  const stats: { label: string; value: string | number; sub: string; href: string; icon: IconName; hot?: boolean }[] = [
    { label: "Total projects", value: published + drafts, sub: t("{p} published · {d} drafts", { p: published, d: drafts }), href: "/admin/projects", icon: "folder" },
    { label: "Clients", value: clients, sub: t("Requests marked “converted”"), href: "/admin/leads", icon: "users" },
    { label: "New leads", value: newLeads, sub: t("Not contacted yet"), href: "/admin/leads", icon: "trending", hot: newLeads > 0 },
    { label: "Pending orders", value: pending, sub: t("New or in progress"), href: "/admin/orders", icon: "inbox", hot: pending > 0 },
    { label: "Revenue", value: money.length ? money.join(" + ") : "—", sub: money.length ? t("Estimated prices of completed orders") : t("No completed order with a price yet"), href: "/admin/orders?status=completed", icon: "euro" },
    { label: "Website visitors", value: traffic ? traffic.totals.visitors : "—", sub: t("Last 30 days"), href: "/admin/analytics", icon: "eye" },
  ];
  const hasTraffic = !!traffic && traffic.totals.views > 0;
  return (
    <>
      <PageHead title="Overview" sub="Everything on the public site is managed from here." />
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 mb-6" data-testid="overview-stats">
        {stats.map((x) => (
          <Link key={x.label} href={x.href}
            className="group rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] p-5 shadow-[var(--shadow)] transition-colors hover:border-[var(--accent)]">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[13px] font-medium text-[var(--muted)]">{t(x.label)}</p>
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--soft)] text-[var(--accent-text)]"><Icon name={x.icon} size={18} /></span>
            </div>
            <p className="mt-1 text-[30px] font-semibold tracking-tight tabular-nums leading-tight break-words">{x.value}</p>
            <p className="mt-1 flex items-center gap-1.5 text-[13px] text-[var(--muted)]">
              {x.hot && <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden />}{x.sub}
            </p>
          </Link>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3 mb-6">
        <Card title="Visitors, last 30 days" className="lg:col-span-2" actions={<Link href="/admin/analytics" className="admin-link text-[14px] font-medium">{t("Full analytics")} →</Link>}>
          {hasTraffic ? <OverviewChart series={traffic!.series} />
            : <p className="text-[var(--muted)]">{t("No visit recorded yet. Visits are counted on the live website only.")}</p>}
        </Card>
        <Card title="Availability" actions={<Link href="/admin/availability" className="admin-link text-[14px] font-medium">{t("Edit")}</Link>}>
          <p className="flex items-center gap-2 text-[20px] font-semibold capitalize">
            <span className={`h-2.5 w-2.5 rounded-full ${availability.status === "available" ? "bg-[var(--accent)]" : availability.status === "busy" ? "bg-[var(--warn)]" : "bg-[var(--danger)]"}`} aria-hidden />
            {t(availability.status)}
          </p>
          <p className="text-[var(--muted)] mt-1">
            {availability.month && availability.year
              ? t("Booking from {date}", { date: new Date(availability.year, availability.month - 1).toLocaleString(loc, { month: "long", year: "numeric" }) })
              : t("No booking date set")}
          </p>
        </Card>
      </div>
      <Card title="Latest orders" actions={<Link href="/admin/orders" className="admin-link text-[14px] font-medium">{t("All orders")} →</Link>}>
        {recent.length === 0 ? <p className="text-[var(--muted)]">{t("No orders yet.")}</p> : (
          <ul className="divide-y divide-[var(--line)]">
            {recent.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 -mx-2 px-2 rounded-lg hover:bg-[var(--bg-3)]">
                  <span><span className="font-medium">{o.name}</span> <span className="text-[var(--muted)] text-[14px]">· {o.categoryTitle || "—"}</span></span>
                  <span className="flex items-center gap-3 text-[13px] text-[var(--muted)]">
                    {o.total != null && <span className="tabular-nums">{formatMoney(o.total, o.currency, lang)}</span>}
                    {o.createdAt.toLocaleDateString(loc, { timeZone: TZ })}
                    <Badge tone={statusTone(o.status)}>{t(statusLabel(o.status))}</Badge>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
