import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { formatMoney, waLink } from "@/lib/format";
import { Card, PageHead } from "@/components/admin/ui";
import { OrderControls } from "./OrderControls";
import { LeadStatusSelect } from "../../leads/LeadStatusSelect";
import { historyFor, summarize } from "@/lib/analytics/activity";
import { duration, pagePath, place, sourceText, when } from "@/components/admin/visit";

export default async function OrderDetail({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdminPage();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const o = await db().query.orders.findFirst({ where: eq(s.orders.id, id) });
  if (!o) notFound();
  const site = await getSetting("site");
  const money = (n: number) => formatMoney(n, site.currency, "en");
  const wa = o.phone ? waLink(o.phone) : "";
  const history = o.visitorId ? await historyFor(o.visitorId) : null;
  const sum = history ? summarize(history.views, history.events) : null;
  const timeline = history ? [
    ...history.views.map((v) => ({ ts: v.ts, text: `Viewed ${pagePath(v.path)}`, sub: v.engagedMs ? duration(v.engagedMs) : "" })),
    ...history.events.map((e) => ({ ts: e.ts, text: `${e.type === "click" ? "Clicked" : "Interested in"} ${e.label}`, sub: "" })),
    { ts: o.createdAt.toISOString(), text: "Submitted this request", sub: "" },
  ].sort((a, b) => +new Date(a.ts) - +new Date(b.ts)) : [];
  const firstVisit = history?.views[0];
  const row = (k: string, v: React.ReactNode) => (
    <div className="grid sm:grid-cols-[180px_1fr] gap-1 py-3 border-b border-[var(--line)] last:border-0">
      <dt className="text-[13px] text-[var(--muted)]">{k}</dt><dd className="break-words whitespace-pre-wrap">{v || "—"}</dd>
    </div>
  );
  return (
    <>
      <Link href="/admin/orders" className="text-[14px] text-[var(--muted)] hover:text-[var(--ink)]">← Orders</Link>
      <PageHead title={o.name} sub={`${o.ref} · received ${o.createdAt.toLocaleString("en-GB", { timeZone: "Indian/Antananarivo" })} · ${o.locale.toUpperCase()}`} />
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
          <Card title="Activity before this request">
            {!history || (history.views.length === 0 && history.events.length === 0) ? (
              <p className="text-[14px] text-[var(--muted)]">No activity history: this visitor did not accept analytics (or it was deleted). Only the form content is available.</p>
            ) : (
              <>
                <dl className="mb-6">
                  {firstVisit && row("First visit", `${when(firstVisit.ts)} · ${sourceText(firstVisit.source, firstVisit.referrer)} · ${place(firstVisit.country, firstVisit.city)} · ${firstVisit.device}`)}
                  {row("Projects viewed", sum!.projects.join(", "))}
                  {row("Services viewed", sum!.services.join(", "))}
                  {row("Buttons clicked", sum!.ctas.join(", "))}
                  {row("Pages", `${history.views.length} page views · ${sum!.pages.length} different pages`)}
                </dl>
                <ol className="grid gap-2 text-[14px] max-h-[420px] overflow-auto pr-2">
                  {timeline.map((x, i) => (
                    <li key={i} className="grid grid-cols-[120px_1fr] gap-3">
                      <span className="text-[var(--muted)] tabular-nums">{when(x.ts)}</span>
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
              {row("Email notification", o.emailSent ? "Sent" : "Not sent (check email settings)")}
              {row("Submitted", o.createdAt.toLocaleString("en-GB", { timeZone: "Indian/Antananarivo" }))}
            </dl>
          </Card>
          <Card title="Lead status"><LeadStatusSelect id={o.id} status={o.leadStatus} /></Card>
          <Card title="Order status"><OrderControls id={o.id} status={o.status} /></Card>
        </div>
      </div>
    </>
  );
}
