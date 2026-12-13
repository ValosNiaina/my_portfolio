import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { Badge, Empty, PageHead } from "@/components/admin/ui";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { dateLocale, makeT } from "@/lib/admin/i18n";
import { ORDER_STATUSES, statusLabel, statusTone, type OrderStatus } from "@/components/admin/orderStatus";

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdminPage();
  const lang = await getAdminLang();
  const t = makeT(lang);
  const sp = await searchParams;
  const status = ORDER_STATUSES.includes(sp.status as OrderStatus) ? (sp.status as OrderStatus) : null;
  const d = db();
  const [rows, counts] = await Promise.all([
    d.select().from(s.orders).where(status ? eq(s.orders.status, status) : undefined).orderBy(desc(s.orders.createdAt)).limit(300),
    d.select({ status: s.orders.status, n: count() }).from(s.orders).groupBy(s.orders.status),
  ]);
  const n = (st: string) => counts.find((c) => c.status === st)?.n ?? 0;
  const total = counts.reduce((a, c) => a + c.n, 0);
  return (
    <>
      <PageHead title="Orders" sub="Project requests and contact messages from the website." />
      <div className="flex flex-wrap gap-2 mb-6">
        {[{ k: null, label: `${t("All")} (${total})` }, ...ORDER_STATUSES.map((k) => ({ k, label: `${t(statusLabel(k))} (${n(k)})` }))].map((f) => (
          <Link key={String(f.k)} href={f.k ? `/admin/orders?status=${f.k}` : "/admin/orders"}
            className={`rounded-full border px-4 py-1.5 text-[14px] ${status === f.k ? "bg-[var(--soft)] text-[var(--soft-ink)] border-[var(--accent)]" : "border-[var(--line)] hover:border-[var(--accent)]"}`}>
            {f.label}
          </Link>
        ))}
      </div>
      {rows.length === 0 ? <Empty text="No orders here yet." /> : (
        <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
          <table className="w-full text-[14px]">
            <thead className="text-left text-[var(--muted)] bg-[var(--bg-2)]">
              <tr><th className="p-3 font-medium">{t("Received")}</th><th className="p-3 font-medium">{t("Client")}</th><th className="p-3 font-medium">{t("Request")}</th><th className="p-3 font-medium">{t("Deadline")}</th><th className="p-3 font-medium">{t("Status")}</th></tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {rows.map((o) => (
                <tr key={o.id} className="hover:bg-[var(--bg-2)]">
                  <td className="p-3 whitespace-nowrap"><Link href={`/admin/orders/${o.id}`} className="underline underline-offset-4">{o.createdAt.toLocaleDateString(dateLocale(lang), { timeZone: "Indian/Antananarivo" })}</Link><span className="block text-[12px] text-[var(--muted)]">{o.ref}</span></td>
                  <td className="p-3"><span className="font-medium">{o.name}</span><span className="block text-[var(--muted)] break-all">{o.email}</span></td>
                  <td className="p-3">{o.categoryTitle || "—"}<span className="block text-[var(--muted)]">{o.items.map((i) => (lang === "fr" ? i.nameFr || i.nameEn : i.nameEn)).join(", ")}</span></td>
                  <td className="p-3 whitespace-nowrap">{o.deadline ?? "—"}</td>
                  <td className="p-3"><Badge tone={statusTone(o.status)}>{t(statusLabel(o.status))}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
