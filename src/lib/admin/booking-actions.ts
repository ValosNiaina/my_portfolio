"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { HHMM, cleanWindows } from "@/lib/booking-core";
import { formatWhen, sendBookingEmail } from "@/lib/booking";
import { mailConfigured } from "@/lib/mail";
import { refreshAdmin } from "@/lib/revalidate";
import { auditNote, changesBetween } from "@/lib/audit";
import { adminAction, userError } from "./action";

const AUDIT = "booking";
const win = z.object({ start: z.string().regex(HHMM, "Use HH:MM."), end: z.string().regex(HHMM, "Use HH:MM.") });

export const saveBookingSettings = adminAction(z.object({
  enabled: z.boolean(),
  duration: z.number().int().min(10).max(240),
  buffer: z.number().int().min(0).max(120),
  noticeHours: z.number().int().min(0).max(24 * 14),
  daysAhead: z.number().int().min(1).max(120),
  hours: z.record(z.string().regex(/^[1-7]$/), z.array(win).max(6)),
  blocked: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(400),
  meetingEn: z.string().trim().max(1000), meetingFr: z.string().trim().max(1000),
}), async (v) => {
  for (const [d, list] of Object.entries(v.hours)) {
    if (list.some((w) => w.start >= w.end)) throw userError("Each opening window must end after it starts.");
    if (cleanWindows(list).length !== list.length) throw userError("Opening windows of the same day must not overlap.");
    v.hours[d as "1"] = cleanWindows(list);
  }
  if (v.enabled && !Object.values(v.hours).some((l) => l.length)) throw userError("Add at least one opening window before turning booking on.");
  const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
  const value = { ...v, blocked: [...new Set(v.blocked)].filter((d) => d >= today).sort() };
  const old = await getSetting("booking");
  await db().insert(s.settings).values({ key: "booking", value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: s.settings.key, set: { value, updatedAt: new Date() } });
  auditNote({ entityId: "booking", target: "Booking settings", changes: changesBetween(old, value, ["enabled", "duration", "buffer", "noticeHours", "daysAhead"]) });
  refreshAdmin();
}, { module: "settings", action: "update" });

async function load(id: number) {
  const [a] = await db().select().from(s.appointments).where(eq(s.appointments.id, id));
  if (!a) throw userError("This call no longer exists.");
  return a;
}
const label = (a: { name: string; startsAt: Date }) => `${a.name} · ${formatWhen({ startsAt: a.startsAt, visitorTz: "" }, "en")}`;

/** Confirms a call; the client gets the "Call confirmed" email with the calendar file (when email is set up). */
export const confirmAppointment = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const a = await load(id);
  if (a.status !== "pending") throw userError("Only a call waiting for confirmation can be confirmed.");
  if (a.startsAt.getTime() < Date.now()) throw userError("This call is in the past.");
  const [u] = await db().update(s.appointments).set({ status: "confirmed", updatedAt: new Date() }).where(eq(s.appointments.id, id)).returning();
  const r = mailConfigured() ? await sendBookingEmail(u, "booking_confirmed") : null;
  auditNote({ target: label(a), changes: [{ field: "status", from: "pending", to: "confirmed" }] });
  refreshAdmin();
  return r?.status === "sent" ? "Call confirmed. The client received the confirmation email." : "Call confirmed. No email was sent (email not configured or template off): tell the client yourself.";
}, { module: AUDIT, action: "confirm" });

export const cancelAppointment = adminAction(z.object({ id: z.number().int(), email: z.boolean() }), async ({ id, email }) => {
  const a = await load(id);
  if (a.status !== "pending" && a.status !== "confirmed") throw userError("This call is already closed.");
  const [u] = await db().update(s.appointments).set({ status: "cancelled", cancelledBy: "owner", linkVersion: a.linkVersion + 1, updatedAt: new Date() }).where(eq(s.appointments.id, id)).returning();
  const r = email && mailConfigured() && a.startsAt.getTime() > Date.now() ? await sendBookingEmail(u, "booking_cancelled") : null;
  auditNote({ target: label(a), changes: [{ field: "status", from: a.status, to: "cancelled" }] });
  refreshAdmin();
  return r?.status === "sent" ? "Call cancelled. The client was told by email." : "Call cancelled.";
}, { module: AUDIT, action: "cancel" });

export const markAppointmentDone = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const a = await load(id);
  if (a.status !== "confirmed" && a.status !== "pending") throw userError("This call is already closed.");
  await db().update(s.appointments).set({ status: "done", updatedAt: new Date() }).where(eq(s.appointments.id, id));
  auditNote({ target: label(a), changes: [{ field: "status", from: a.status, to: "done" }] });
  refreshAdmin();
}, { module: AUDIT, action: "done" });

export const saveAppointmentNote = adminAction(z.object({ id: z.number().int(), note: z.string().trim().max(3000) }), async ({ id, note }) => {
  const a = await load(id);
  await db().update(s.appointments).set({ note, updatedAt: new Date() }).where(eq(s.appointments.id, id));
  auditNote({ target: label(a) });
  refreshAdmin();
}, { module: AUDIT, action: "note" });
