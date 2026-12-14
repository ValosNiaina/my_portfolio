import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { renewSubscriptions } from "@/lib/subscriptions";
import { METHODS, todayMg } from "@/lib/revenue";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { makeT } from "@/lib/admin/i18n";
import { Badge, PageHead } from "@/components/admin/ui";
import { SUB_STATUS_LABEL } from "../status";
import { SubscriptionDetail } from "./SubscriptionDetail";

export const dynamic = "force-dynamic";

export default async function SubscriptionPage({ params }: PageProps<"/admin/subscriptions/[id]">) {
  await requireAdminPage();
  const lang = await getAdminLang();
  const t = makeT(lang);
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  await renewSubscriptions();
  const [x] = await db().select().from(s.subscriptions).where(eq(s.subscriptions.id, id));
  if (!x) notFound();
  const periods = await db().select().from(s.subscriptionPeriods).where(eq(s.subscriptionPeriods.subscriptionId, id)).orderBy(desc(s.subscriptionPeriods.startsOn));
  const st = SUB_STATUS_LABEL[x.status] ?? { label: x.status, tone: "muted" as const };
  return (
    <>
      <p className="mb-3 text-[14px]"><Link href="/admin/subscriptions" className="text-[var(--muted)] hover:text-[var(--ink)]">← {t("Subscriptions")}</Link></p>
      <PageHead title={x.clientName} sub={`${x.planName}${x.company ? ` · ${x.company}` : ""}`} actions={<Badge tone={st.tone}>{st.label}</Badge>} />
      <SubscriptionDetail
        sub={{
          id: x.id, clientName: x.clientName, clientEmail: x.clientEmail, company: x.company, message: x.message, note: x.note,
          status: x.status, currency: x.currency, amount: x.amount, market: x.market, locale: x.locale,
          requestsPerMonth: x.requestsPerMonth, fx: x.fx ?? null, startedOn: x.startedOn, createdAt: x.createdAt.toISOString(),
        }}
        periods={periods.map((p) => ({ id: p.id, startsOn: p.startsOn, endsOn: p.endsOn, amount: p.amount, currency: p.currency, requestsUsed: p.requestsUsed, paymentId: p.paymentId }))}
        today={todayMg()}
        methods={METHODS}
      />
    </>
  );
}
