"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { addDays } from "@/lib/reminders";
import { todayMg } from "@/lib/revenue";
import { refreshAdmin } from "@/lib/revalidate";
import { auditNote, changesBetween } from "@/lib/audit";
import { adminAction, userError } from "./action";

const AUDIT = "reminders";
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.");

async function load(id: number) {
  const [r] = await db().select().from(s.reminders).where(eq(s.reminders.id, id));
  if (!r) throw userError("This reminder no longer exists.");
  return r;
}
const target = (r: { orderId: number | null; quoteId: number | null; note: string; dueOn: string }) =>
  [r.dueOn, r.quoteId ? `quote #${r.quoteId}` : r.orderId ? `request #${r.orderId}` : "", r.note.slice(0, 60)].filter(Boolean).join(" · ");

/** A reminder for you, alone or on a request / quote. Nothing is ever sent to the client. */
export const addReminder = adminAction(z.object({
  dueOn: day, note: z.string().trim().max(500),
  orderId: z.number().int().nullable(), quoteId: z.number().int().nullable(),
}), async (v) => {
  if (v.dueOn < "2000-01-01") throw userError("Use a valid date.");
  if (!v.note && !v.orderId && !v.quoteId) throw userError("Write what to do.");
  let orderId = v.orderId;
  if (v.quoteId) {
    const [q] = await db().select({ orderId: s.quotes.orderId }).from(s.quotes).where(eq(s.quotes.id, v.quoteId));
    if (!q) throw userError("This quote no longer exists.");
    orderId = orderId ?? q.orderId;
  } else if (orderId) {
    const [o] = await db().select({ id: s.orders.id }).from(s.orders).where(eq(s.orders.id, orderId));
    if (!o) throw userError("This request no longer exists.");
  }
  const [r] = await db().insert(s.reminders).values({ dueOn: v.dueOn, note: v.note, orderId, quoteId: v.quoteId }).returning();
  auditNote({ entityId: r.id, target: target(r) });
  refreshAdmin();
  return r.id;
}, { module: AUDIT, action: "create" });

export const setReminderDone = adminAction(z.object({ id: z.number().int(), done: z.boolean() }), async ({ id, done }) => {
  const r = await load(id);
  await db().update(s.reminders).set({ doneAt: done ? new Date() : null }).where(eq(s.reminders.id, id));
  auditNote({ target: target(r) });
  refreshAdmin();
}, { module: AUDIT, action: (i) => (i.done ? "complete" : "undo") });

/** Later: +N days from today (or a chosen date). */
export const postponeReminder = adminAction(z.object({ id: z.number().int(), days: z.number().int().min(1).max(365).nullable(), dueOn: day.nullable() }), async ({ id, days, dueOn }) => {
  const r = await load(id);
  const next = dueOn ?? addDays(todayMg(), days ?? 1);
  await db().update(s.reminders).set({ dueOn: next, doneAt: null }).where(eq(s.reminders.id, id));
  auditNote({ target: target(r), changes: [{ field: "dueOn", from: r.dueOn, to: next }] });
  refreshAdmin();
}, { module: AUDIT, action: "postpone" });

export const deleteReminder = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const r = await load(id);
  await db().delete(s.reminders).where(eq(s.reminders.id, id));
  auditNote({ target: target(r) });
  refreshAdmin();
}, { module: AUDIT, action: "delete" });

export const saveReminderSettings = adminAction(z.object({ quoteFollowUpDays: z.number().int().min(0).max(60), recapEmail: z.boolean() }), async (v) => {
  const old = await getSetting("reminders");
  await db().insert(s.settings).values({ key: "reminders", value: v, updatedAt: new Date() })
    .onConflictDoUpdate({ target: s.settings.key, set: { value: v, updatedAt: new Date() } });
  auditNote({ entityId: "reminders", target: "Reminder settings", changes: changesBetween(old, v) });
  refreshAdmin();
}, { module: "settings", action: "update" });
