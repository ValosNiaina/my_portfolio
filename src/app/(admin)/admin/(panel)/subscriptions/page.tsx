import Link from "next/link";
import { asc } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { listSubscriptions, monthlySummary, renewSubscriptions } from "@/lib/subscriptions";
import { formatMinor } from "@/lib/quote-core";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { makeT } from "@/lib/admin/i18n";
import { Badge, Card, Empty, PageHead } from "@/components/admin/ui";
import { SUB_STATUS_LABEL } from "./status";
import { AddSubscriber, PlansManager } from "./SubscriptionsClient";

export const dynamic = "force-dynamic";

export default async function SubscriptionsPage() {
  await requireAdminPage();
  const lang = await getAdminLang();
  const t = makeT(lang);
  await renewSubscriptions(); // months that started since the last visit appear right away
  const [subs, summary, plans, site] = await Promise.all([
    listSubscriptions(), monthlySummary(),
    db().select().from(s.plans).orderBy(asc(s.plans.sort), asc(s.plans.id)),
    getSetting("site"),
  ]);
  const fmt = (a: number | null, c: string) => (a == null ? t("On quote") : formatMinor(a, c, lang));
  return (
    <>
      <PageHead title="Subscriptions" sub="Monthly design plans. A subscription starts as a request (from the site or added by you); you agree the start and the payment with the client, then activate it. Payments are recorded by hand and appear in Revenue." />
      <div className="grid gap-4 sm:grid-cols-3 mb-6" data-testid="sub-summary">
        <Card><p className="text-[13px] text-[var(--muted)]">{t("Active subscriptions")}</p><p className="text-[28px] font-semibold tabular-nums">{summary.reduce((n, x) => n + x.n, 0)}</p></Card>
        <Card><p className="text-[13px] text-[var(--muted)]">{t("Monthly total (active)")}</p>
          <p className="text-[20px] font-semibold tabular-nums">{summary.filter((x) => x.total > 0).map((x) => formatMinor(x.total, x.currency, lang)).join(" · ") || "—"}</p>
          <p className="text-[12px] text-[var(--muted)]">{t("Per currency, never converted.")}</p></Card>
        <Card><p className="text-[13px] text-[var(--muted)]">{t("New requests")}</p><p className="text-[28px] font-semibold tabular-nums">{subs.filter((x) => x.status === "requested").length}</p></Card>
      </div>
      <Card title={t("Subscribers")} className="mb-6" actions={plans.length ? <AddSubscriber plans={plans.map((p) => ({ id: p.id, name: p.nameEn }))} /> : undefined}>
        {subs.length === 0 ? <Empty text="No subscriber yet." /> : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-[14px] min-w-[640px]" data-testid="subs-table">
              <thead><tr className="text-left text-[12px] text-[var(--muted)]">
                <th className="px-2 py-2 font-medium">{t("Client")}</th><th className="px-2 py-2 font-medium">{t("Plan")}</th><th className="px-2 py-2 font-medium">{t("Status")}</th>
                <th className="px-2 py-2 font-medium text-right">{t("Per month")}</th><th className="px-2 py-2 font-medium">{t("Next month")}</th><th className="px-2 py-2 font-medium">{t("Unpaid")}</th>
              </tr></thead>
              <tbody>
                {subs.map((x) => (
                  <tr key={x.id} className="border-t border-[var(--line)]">
                    <td className="px-2 py-2.5"><Link className="font-medium underline underline-offset-4" href={`/admin/subscriptions/${x.id}`}>{x.clientName}</Link>{x.company && <span className="block text-[12px] text-[var(--muted)]">{x.company}</span>}</td>
                    <td className="px-2 py-2.5">{x.planName}</td>
                    <td className="px-2 py-2.5"><Badge tone={SUB_STATUS_LABEL[x.status]?.tone ?? "muted"}>{SUB_STATUS_LABEL[x.status]?.label ?? x.status}</Badge></td>
                    <td className="px-2 py-2.5 text-right tabular-nums whitespace-nowrap">{fmt(x.amount, x.currency)}</td>
                    <td className="px-2 py-2.5 tabular-nums">{x.next ?? "—"}</td>
                    <td className="px-2 py-2.5">{x.unpaid > 0 ? <Badge tone="warn">{t("{n} month(s)", { n: x.unpaid })}</Badge> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <PlansManager plans={plans.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() }))} currency={site.currency} />
    </>
  );
}
