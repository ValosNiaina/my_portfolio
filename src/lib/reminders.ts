import "server-only";
import { renewSubscriptions } from "@/lib/subscriptions";
import { and, asc, desc, eq, isNotNull, isNull, lte, gt, lt, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getSetting, getSiteData } from "@/lib/data";
import { ownerEmail, sendMail } from "@/lib/mail";
import { notify } from "@/lib/notifications";
import { siteBase } from "@/lib/seo";
import { todayMg } from "@/lib/revenue";

export type ReminderRow = Awaited<ReturnType<typeof listReminders>>[number];

const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);

/** Reminders with what they are about (request / quote), oldest due first. */
export async function listReminders(where?: ReturnType<typeof and>, order: "due" | "done" = "due", limit = 300) {
  return db().select({
    id: s.reminders.id, dueOn: s.reminders.dueOn, note: s.reminders.note, auto: s.reminders.auto, doneAt: s.reminders.doneAt,
    orderId: s.reminders.orderId, quoteId: s.reminders.quoteId,
    orderRef: s.orders.ref, orderName: s.orders.name, orderEmail: s.orders.email, leadStatus: s.orders.leadStatus,
    quoteNumber: s.quotes.number, quoteClient: s.quotes.clientName, quoteStatus: s.quotes.status,
  }).from(s.reminders)
    .leftJoin(s.orders, eq(s.orders.id, s.reminders.orderId))
    .leftJoin(s.quotes, eq(s.quotes.id, s.reminders.quoteId))
    .where(where)
    .orderBy(...(order === "due" ? [asc(s.reminders.dueOn), asc(s.reminders.id)] : [desc(s.reminders.doneAt)]))
    .limit(limit);
}

export async function remindersFor(t: { orderId?: number; quoteId?: number }) {
  return listReminders(t.orderId ? eq(s.reminders.orderId, t.orderId) : eq(s.reminders.quoteId, t.quoteId ?? -1), "due", 50);
}

/** Open reminders due today or earlier (the sidebar badge). */
export async function dueCount() {
  const [r] = await db().select({ n: sql<number>`count(*)::int` }).from(s.reminders).where(and(isNull(s.reminders.doneAt), lte(s.reminders.dueOn, todayMg())));
  return r?.n ?? 0;
}

/**
 * Automatic suggestions: a quote sent N days ago without an answer gets a reminder (once).
 * Suggestions whose quote got an answer since are closed by themselves.
 */
export async function makeSuggestions() {
  const cfg = await getSetting("reminders");
  const d = db();
  await d.update(s.reminders).set({ doneAt: new Date() }).where(and(
    isNull(s.reminders.doneAt), isNotNull(s.reminders.auto), isNotNull(s.reminders.quoteId),
    sql`${s.reminders.quoteId} in (select id from quotes where status <> 'sent')`,
  ));
  if (cfg.quoteFollowUpDays <= 0) return 0;
  const old = await d.select({ id: s.quotes.id, orderId: s.quotes.orderId }).from(s.quotes)
    .where(and(eq(s.quotes.status, "sent"), lt(s.quotes.sentAt, new Date(Date.now() - cfg.quoteFollowUpDays * 86400_000))));
  if (!old.length) return 0;
  const made = await d.insert(s.reminders).values(old.map((q) => ({ dueOn: todayMg(), quoteId: q.id, orderId: q.orderId, auto: `quote-noreply:${q.id}` })))
    .onConflictDoNothing().returning({ id: s.reminders.id });
  return made.length;
}

const label = (r: ReminderRow) => [r.quoteNumber ? `${r.quoteNumber} · ${r.quoteClient}` : r.orderRef ? `${r.orderRef} · ${r.orderName}` : "", r.note || (r.auto ? "Quote sent without an answer: follow up" : "")].filter(Boolean).join(" — ");

/**
 * Once per Madagascar day (from 07:00): suggestions, then one notification and one recap email
 * (to you only) when something is due. Claimed atomically so it never runs twice a day.
 */
export async function runReminders(o: { cron?: boolean } = {}) {
  await makeSuggestions();
  await renewSubscriptions().catch((e) => console.error("[subscriptions] renewal failed", e));
  // the scheduled run is 07:00 in Madagascar; the fallback (dashboard visits) waits for the same hour
  const hour = Number(new Date().toLocaleString("en-GB", { timeZone: "Indian/Antananarivo", hour: "2-digit", hour12: false }));
  if (!o.cron && hour < 7) return { sent: false, due: 0 };
  const today = todayMg();
  const claim = await db().execute(sql`insert into settings (key, value, updated_at) values ('reminders_last_run', ${JSON.stringify({ date: today })}::jsonb, now())
    on conflict (key) do update set value = excluded.value, updated_at = now() where settings.value->>'date' is distinct from ${today} returning key`) as unknown as unknown[];
  if (!claim.length) return { sent: false, due: 0 };
  const due = await listReminders(and(isNull(s.reminders.doneAt), lte(s.reminders.dueOn, today)));
  if (!due.length) return { sent: false, due: 0 };
  const overdue = due.filter((r) => r.dueOn < today).length;
  await notify({ type: "reminders", href: "/admin/reminders", data: { today: due.length - overdue, overdue } });
  const cfg = await getSetting("reminders");
  if (cfg.recapEmail) {
    const [{ site, profile }, base] = await Promise.all([getSiteData(), siteBase()]);
    const line = (r: ReminderRow) => `• ${r.dueOn < today ? `[${r.dueOn}] ` : ""}${label(r) || "Reminder"}`;
    await sendMail({
      to: ownerEmail(site, profile),
      subject: `Follow-ups for today: ${due.length}`,
      text: [`Good morning,`, "", overdue ? `Overdue (${overdue}):\n${due.filter((r) => r.dueOn < today).map(line).join("\n")}\n` : "",
        due.length - overdue ? `Today (${due.length - overdue}):\n${due.filter((r) => r.dueOn === today).map(line).join("\n")}\n` : "",
        `Open the list: ${base}/admin/reminders`, "", "Nothing is ever sent to your clients automatically."].filter((x) => x !== "").join("\n"),
    });
  }
  return { sent: true, due: due.length };
}

export const remindersGroups = async () => {
  const today = todayMg();
  const [open, done] = await Promise.all([
    listReminders(isNull(s.reminders.doneAt)),
    listReminders(and(isNotNull(s.reminders.doneAt), gt(s.reminders.doneAt, new Date(Date.now() - 30 * 86400_000))), "done", 50),
  ]);
  return {
    today, overdue: open.filter((r) => r.dueOn < today), due: open.filter((r) => r.dueOn === today),
    upcoming: open.filter((r) => r.dueOn > today), done, soon: addDays(today, 3),
  };
};
export { addDays };
