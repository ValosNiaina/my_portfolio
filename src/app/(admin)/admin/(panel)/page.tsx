import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { Badge, Card, PageHead } from "@/components/admin/ui";
import { statusTone, statusLabel } from "@/components/admin/orderStatus";

export default async function Overview() {
  await requireAdminPage();
  const d = db();
  const c = async (q: Promise<{ n: number }[]>) => (await q)[0].n;
  const [published, drafts, services, activeServices, testimonials, newOrders, recent, availability] = await Promise.all([
    c(d.select({ n: count() }).from(s.projects).where(eq(s.projects.status, "published"))),
    c(d.select({ n: count() }).from(s.projects).where(eq(s.projects.status, "draft"))),
    c(d.select({ n: count() }).from(s.services)),
    c(d.select({ n: count() }).from(s.services).where(eq(s.services.active, true))),
    c(d.select({ n: count() }).from(s.testimonials)),
    c(d.select({ n: count() }).from(s.orders).where(eq(s.orders.status, "new"))),
    d.select().from(s.orders).orderBy(desc(s.orders.createdAt)).limit(6),
    getSetting("availability"),
  ]);
  const stats = [
    { label: "Published projects", value: published, href: "/admin/projects" },
    { label: "Draft projects", value: drafts, href: "/admin/projects" },
    { label: "Services (active / total)", value: `${activeServices} / ${services}`, href: "/admin/services" },
    { label: "Testimonials", value: testimonials, href: "/admin/testimonials" },
    { label: "New orders", value: newOrders, href: "/admin/orders?status=new", hot: newOrders > 0 },
  ];
  return (
    <>
      <PageHead title="Overview" sub="Everything on the public site is managed from here." />
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-5 mb-8">
        {stats.map((x) => (
          <Link key={x.label} href={x.href} className={`rounded-xl border p-5 transition-colors hover:border-[var(--ink)] ${x.hot ? "border-[var(--accent)]" : "border-[var(--line)]"} bg-[var(--bg-2)]`}>
            <p className="text-[34px] font-semibold tracking-tight tabular-nums">{x.value}</p>
            <p className="text-[13px] text-[var(--muted)]">{x.label}</p>
          </Link>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Latest orders" className="lg:col-span-2" actions={<Link href="/admin/orders" className="text-[14px] underline underline-offset-4">All orders</Link>}>
          {recent.length === 0 ? <p className="text-[var(--muted)]">No orders yet.</p> : (
            <ul className="divide-y divide-[var(--line)]">
              {recent.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:opacity-80">
                    <span><span className="font-medium">{o.name}</span> <span className="text-[var(--muted)] text-[14px]">· {o.categoryTitle || "—"}</span></span>
                    <span className="flex items-center gap-3 text-[13px] text-[var(--muted)]">
                      {o.createdAt.toLocaleDateString("en-GB")}
                      <Badge tone={statusTone(o.status)}>{statusLabel(o.status)}</Badge>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Availability" actions={<Link href="/admin/availability" className="text-[14px] underline underline-offset-4">Edit</Link>}>
          <p className="text-[22px] font-semibold capitalize">{availability.status}</p>
          <p className="text-[var(--muted)] mt-1">
            {availability.month && availability.year
              ? `Booking from ${new Date(availability.year, availability.month - 1).toLocaleString("en-GB", { month: "long", year: "numeric" })}`
              : "No booking date set"}
          </p>
        </Card>
      </div>
    </>
  );
}
