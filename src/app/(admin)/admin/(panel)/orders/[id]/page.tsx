import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { formatMoney, waLink } from "@/lib/format";
import { Card, PageHead } from "@/components/admin/ui";
import { OrderControls } from "./OrderControls";

export default async function OrderDetail({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdminPage();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const o = await db().query.orders.findFirst({ where: eq(s.orders.id, id) });
  if (!o) notFound();
  const site = await getSetting("site");
  const money = (n: number) => formatMoney(n, site.currency, "en");
  const wa = o.phone ? waLink(o.phone) : "";
  const row = (k: string, v: React.ReactNode) => (
    <div className="grid sm:grid-cols-[180px_1fr] gap-1 py-3 border-b border-[var(--line)] last:border-0">
      <dt className="text-[13px] text-[var(--muted)]">{k}</dt><dd className="break-words whitespace-pre-wrap">{v || "—"}</dd>
    </div>
  );
  return (
    <>
      <Link href="/admin/orders" className="text-[14px] text-[var(--muted)] hover:text-[var(--ink)]">← Orders</Link>
      <PageHead title={o.name} sub={`${o.ref} · received ${o.createdAt.toLocaleString("en-GB")} · ${o.locale.toUpperCase()}`} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 grid gap-6 content-start">
          <Card title="Request">
            <dl>
              {row("Category", o.categoryTitle)}
              {o.items.length > 0 && row("Services", (
                <ul>{o.items.map((i) => <li key={i.id}>{i.nameEn} <span className="text-[var(--muted)]">· {i.price != null && i.priceMode !== "quote" ? `${i.priceMode === "from" ? "from " : ""}${money(i.price)}` : "on quote"}</span></li>)}</ul>
              ))}
              {o.total != null && row("Estimated total", money(o.total))}
              {row("Description", o.description)}
              {row("Specifications", o.specifications)}
              {row("Deadline", o.deadline)}
              {row("Budget", o.budget)}
            </dl>
          </Card>
        </div>
        <div className="grid gap-6 content-start">
          <Card title="Customer">
            <dl>
              {row("Name", o.name)}
              {row("Email", <a className="underline underline-offset-4" href={`mailto:${o.email}?subject=${encodeURIComponent(`Re: ${o.ref}`)}`}>{o.email}</a>)}
              {row("Phone", o.phone && (wa ? <a className="underline underline-offset-4" href={wa} target="_blank" rel="noopener noreferrer">{o.phone} (WhatsApp ↗)</a> : o.phone))}
              {row("Company", o.company)}
              {row("Email notification", o.emailSent ? "Sent" : "Not sent (check email settings)")}
            </dl>
          </Card>
          <Card title="Status"><OrderControls id={o.id} status={o.status} /></Card>
        </div>
      </div>
    </>
  );
}
