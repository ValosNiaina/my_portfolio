import Link from "next/link";
import { and, asc, desc, gte, inArray, lt, or } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { bookingOpen, MG_TZ } from "@/lib/booking";
import { hasHours } from "@/lib/booking-core";
import { mailConfigured } from "@/lib/mail";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { dateLocale, makeT } from "@/lib/admin/i18n";
import { Badge, Card, Empty, PageHead } from "@/components/admin/ui";
import { AppointmentActions, AppointmentNote, BookingSettingsForm } from "./BookingClient";

const STATUS: Record<string, [string, "warn" | "ok" | "muted" | "danger" | "info"]> = {
  pending: ["Waiting for confirmation", "warn"], confirmed: ["Confirmed", "ok"], done: ["Done", "info"], cancelled: ["Call cancelled", "muted"],
};

export default async function BookingPage() {
  await requireAdminPage();
  const lang = await getAdminLang();
  const t = makeT(lang);
  const loc = dateLocale(lang);
  const now = new Date();
  const [cfg, upcoming, past] = await Promise.all([
    getSetting("booking"),
    db().select().from(s.appointments).where(and(gte(s.appointments.endsAt, now), inArray(s.appointments.status, ["pending", "confirmed"]))).orderBy(asc(s.appointments.startsAt)),
    db().select().from(s.appointments).where(or(lt(s.appointments.endsAt, now), inArray(s.appointments.status, ["done", "cancelled"]))).orderBy(desc(s.appointments.startsAt)).limit(50),
  ]);
  const open = bookingOpen(cfg);
  const when = (d: Date) => d.toLocaleString(loc, { timeZone: MG_TZ, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const theirs = (d: Date, tz: string) => (tz && tz !== MG_TZ ? `${d.toLocaleTimeString(loc, { timeZone: tz, hour: "2-digit", minute: "2-digit" })} ${t("for the client")} (${tz.replace(/_/g, " ")})` : "");
  const list = (rows: typeof upcoming, testid: string) => (
    <ul className="divide-y divide-[var(--line)]" data-testid={testid}>
      {rows.map((a) => {
        const future = a.startsAt > now;
        return (
          <li key={a.id} className="py-4 grid gap-3 lg:grid-cols-[1fr_280px]" data-appt={a.id}>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <b className="tabular-nums capitalize">{when(a.startsAt)}</b>
                <Badge tone={STATUS[a.status]?.[1] ?? "muted"}>{t(STATUS[a.status]?.[0] ?? a.status)}</Badge>
                {a.cancelledBy && <span className="text-[12px] text-[var(--muted)]">{t(a.cancelledBy === "client" ? "by the client" : "by you")}</span>}
              </p>
              {theirs(a.startsAt, a.visitorTz) && <p className="text-[13px] text-[var(--muted)]">{theirs(a.startsAt, a.visitorTz)}</p>}
              <p className="mt-1">{a.name} · <a className="underline underline-offset-4 break-all" href={`mailto:${a.email}`}>{a.email}</a>
                {a.orderId && <> · <Link className="admin-link text-[14px]" href={`/admin/orders/${a.orderId}`}>{t("Open the request")}</Link></>}</p>
              {a.topic && <p className="mt-1 text-[14px] text-[var(--muted)] whitespace-pre-line break-words">{a.topic}</p>}
              <div className="mt-2"><AppointmentActions id={a.id} status={a.status} future={future} /></div>
            </div>
            <AppointmentNote id={a.id} initial={a.note} />
          </li>
        );
      })}
    </ul>
  );
  return (
    <>
      <PageHead title="Call booking" sub="Visitors pick a free slot in your opening hours (Madagascar time). You confirm or cancel each call here."
        actions={open ? <a href="/fr/book" target="_blank" rel="noreferrer" className="h-10 px-4 rounded-lg border border-[var(--line)] inline-flex items-center text-[14px] font-medium hover:border-[var(--accent)]">{t("See the public page")} ↗</a> : undefined} />
      <Card className="mb-6">
        <p className="text-[14px]" data-testid="booking-state">
          {open ? t("Booking is on: the page “Book a call” is visible on the website (Contact page and its own address).")
            : !hasHours(cfg) ? t("Booking is off. Add your opening hours below, then turn it on.") : t("Booking is off: the public page is hidden.")}
        </p>
        {!mailConfigured() && <p className="text-[13px] text-[var(--muted)] mt-1">{t("Email is not configured yet (Resend): bookings still arrive here and in the notifications, but no email is sent to you or to the client.")}</p>}
      </Card>
      <Card title="Upcoming calls" className="mb-6">{upcoming.length === 0 ? <Empty text="No upcoming call." /> : list(upcoming, "upcoming-calls")}</Card>
      <BookingSettingsForm initial={cfg} />
      {past.length > 0 && <Card title="Past and cancelled calls" className="mt-6">{list(past, "past-calls")}</Card>}
    </>
  );
}
