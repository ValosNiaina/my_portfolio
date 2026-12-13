import "server-only";
import { timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { keyed } from "@/lib/reactions/server";
import { siteBase } from "@/lib/seo";
import { pickLang, sendLogged, varsForOrder } from "@/lib/email-templates";
import { renderTemplate } from "@/lib/email-templates-core";
import { computeSlots, hasHours, type Busy } from "@/lib/booking-core";
import type { BookingSettings } from "@/content/defaults";

export type Appointment = typeof s.appointments.$inferSelect;
const ACTIVE = ["pending", "confirmed"];
export const MG_TZ = "Indian/Antananarivo";

/** Booking is offered only when it is switched on and has opening hours. */
export const bookingOpen = (cfg: BookingSettings) => cfg.enabled && hasHours(cfg);

async function busy(q: Pick<ReturnType<typeof db>, "select"> = db()): Promise<Busy[]> {
  const rows = await q.select({ a: s.appointments.startsAt, b: s.appointments.endsAt }).from(s.appointments)
    .where(and(inArray(s.appointments.status, ACTIVE), gt(s.appointments.endsAt, new Date(Date.now() - 86400_000))));
  return rows.map((r) => ({ start: r.a.getTime(), end: r.b.getTime() }));
}

export async function availableSlots() {
  const cfg = await getSetting("booking");
  if (!bookingOpen(cfg)) return { open: false as const, slots: [] as string[], duration: cfg.duration };
  return { open: true as const, slots: computeSlots(cfg, await busy()), duration: cfg.duration };
}

const validTz = (tz: string) => { try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; } };

/**
 * Books a slot. The slot is re-checked against the current settings and bookings inside a
 * transaction holding a lock, and the unique index backs it up: two people can't get the same call.
 */
export async function createBooking(v: { slot: string; name: string; email: string; topic: string; locale: "en" | "fr"; tz: string }) {
  const cfg = await getSetting("booking");
  if (!bookingOpen(cfg)) return { ok: false as const, error: "closed" };
  const start = new Date(v.slot);
  if (Number.isNaN(start.getTime())) return { ok: false as const, error: "slot" };
  const iso = start.toISOString();
  try {
    const row = await db().transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(4210001)`);
      if (!computeSlots(cfg, await busy(tx)).includes(iso)) return null;
      const [lead] = await tx.select({ id: s.orders.id }).from(s.orders).where(sql`lower(${s.orders.email}) = ${v.email.toLowerCase()}`).orderBy(desc(s.orders.createdAt)).limit(1);
      const [a] = await tx.insert(s.appointments).values({
        startsAt: start, endsAt: new Date(start.getTime() + cfg.duration * 60_000), name: v.name, email: v.email, topic: v.topic,
        locale: v.locale, visitorTz: validTz(v.tz) ? v.tz : "", orderId: lead?.id ?? null,
      }).returning();
      return a;
    });
    return row ? { ok: true as const, appointment: row } : { ok: false as const, error: "taken" };
  } catch (e) {
    if (String((e as Error).message).includes("appointments_active_start_uq")) return { ok: false as const, error: "taken" };
    throw e;
  }
}

/* ── Signed link (see / cancel / calendar file) ─────────── */

const b64 = (v: string) => Buffer.from(v).toString("base64url");
export async function signBookingToken(a: Pick<Appointment, "id" | "linkVersion" | "startsAt">) {
  const exp = Math.floor(a.startsAt.getTime() / 1000) + 14 * 86400;
  const payload = `${a.id}.${a.linkVersion}.${exp}`;
  return `${b64(payload)}.${await keyed("booking-link:" + payload, 40)}`;
}

export async function verifyBookingToken(token: string): Promise<{ ok: true; appointment: Appointment } | { ok: false; reason: "invalid" | "expired" }> {
  const [p, sig] = token.split(".");
  if (!p || !sig || sig.length !== 40) return { ok: false, reason: "invalid" };
  const payload = Buffer.from(p, "base64url").toString();
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(payload);
  if (!m) return { ok: false, reason: "invalid" };
  const want = Buffer.from(await keyed("booking-link:" + payload, 40));
  if (want.length !== Buffer.from(sig).length || !timingSafeEqual(want, Buffer.from(sig))) return { ok: false, reason: "invalid" };
  if (Number(m[3]) * 1000 < Date.now()) return { ok: false, reason: "expired" };
  const [a] = await db().select().from(s.appointments).where(eq(s.appointments.id, Number(m[1])));
  if (!a || a.linkVersion !== Number(m[2])) return { ok: false, reason: "invalid" };
  return { ok: true, appointment: a };
}

export const manageLink = async (a: Appointment) => `${await siteBase()}/api/booking/manage?t=${await signBookingToken(a)}`;

/* ── Display ───────────────────────────────────────────── */

/** "Tuesday 6 January, 10:00 (Europe/Paris) · 12:00 in Madagascar", in the client's language and time zone. */
export function formatWhen(a: Pick<Appointment, "startsAt" | "visitorTz">, locale: string) {
  const fr = locale === "fr";
  const loc = fr ? "fr-FR" : "en-GB";
  const tz = a.visitorTz && a.visitorTz !== MG_TZ ? a.visitorTz : MG_TZ;
  const day = a.startsAt.toLocaleDateString(loc, { timeZone: tz, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const time = (z: string) => a.startsAt.toLocaleTimeString(loc, { timeZone: z, hour: "2-digit", minute: "2-digit" });
  if (tz === MG_TZ) return `${day}, ${time(MG_TZ)} (${fr ? "heure de Madagascar" : "Madagascar time"})`;
  return `${day}, ${time(tz)} (${tz.replace(/_/g, " ")}) · ${time(MG_TZ)} ${fr ? "à Madagascar" : "in Madagascar"}`;
}

/* ── Calendar file ─────────────────────────────────────── */

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsText = (v: string) => v.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const fold = (line: string) => { const out: string[] = []; let l = line; while (Buffer.byteLength(l) > 74) { let n = 74; while (Buffer.byteLength(l.slice(0, n)) > 74) n--; out.push(l.slice(0, n)); l = " " + l.slice(n); } out.push(l); return out.join("\r\n"); };

export async function buildIcs(a: Appointment) {
  const [profile, cfg, host] = await Promise.all([getSetting("profile"), getSetting("booking"), siteBase()]);
  const fr = a.locale === "fr";
  const meeting = (fr ? cfg.meetingFr || cfg.meetingEn : cfg.meetingEn || cfg.meetingFr).trim();
  const domain = host.replace(/^https?:\/\//, "").split("/")[0] || "portfolio";
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Portfolio//Booking//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", `UID:appointment-${a.id}@${domain}`, `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(a.startsAt)}`, `DTEND:${icsDate(a.endsAt)}`,
    `SUMMARY:${icsText(`${fr ? "Appel avec" : "Call with"} ${profile.artistName}`)}`,
    ...(meeting ? [`DESCRIPTION:${icsText(meeting)}`] : []),
    `STATUS:${a.status === "cancelled" ? "CANCELLED" : a.status === "confirmed" ? "CONFIRMED" : "TENTATIVE"}`,
    `SEQUENCE:${a.linkVersion}`, "END:VEVENT", "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

/* ── Emails ────────────────────────────────────────────── */

export async function bookingVars(a: Appointment, locale: string) {
  const cfg = await getSetting("booking");
  const fr = locale === "fr";
  const base = await varsForOrder({ name: a.name, ref: "", items: [], categoryTitle: "", createdAt: a.createdAt }, locale);
  return { ...base, appointment: formatWhen(a, locale), meeting_info: (fr ? cfg.meetingFr || cfg.meetingEn : cfg.meetingEn || cfg.meetingFr).trim(), manage_link: await manageLink(a) };
}

/** Sends one of the booking templates (if active). Returns null when the template is off or empty. */
export async function sendBookingEmail(a: Appointment, key: "booking_received" | "booking_confirmed" | "booking_cancelled") {
  const [t] = await db().select().from(s.emailTemplates).where(and(eq(s.emailTemplates.key, key), eq(s.emailTemplates.active, true)));
  if (!t) return null;
  const lang = pickLang(t, a.locale);
  if (!lang.subject || !lang.body) return null;
  const vars = await bookingVars(a, lang.locale);
  const ics = key === "booking_confirmed" ? [{ filename: "call.ics", content: Buffer.from(await buildIcs(a)).toString("base64"), contentType: "text/calendar; charset=utf-8; method=PUBLISH" }] : undefined;
  return sendLogged({
    to: a.email, subject: renderTemplate(lang.subject, vars), body: renderTemplate(lang.body, vars).replace(/\n{3,}/g, "\n\n"),
    locale: lang.locale, kind: "booking", orderId: a.orderId, templateId: t.id, templateName: t.name, attachments: ics,
  });
}
