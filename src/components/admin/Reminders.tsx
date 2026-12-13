"use client";
import { useState } from "react";
import Link from "next/link";
import { addReminder, deleteReminder, postponeReminder, saveReminderSettings, setReminderDone } from "@/lib/admin/reminder-actions";
import type { ReminderSettings } from "@/content/defaults";
import { Badge, Button, Field, Input, Select, Toggle, useAction, useConfirm, useDateLocale, useT } from "@/components/admin/ui";

export type ReminderView = {
  id: number; dueOn: string; note: string; auto: string | null; doneAt: string | null;
  orderId: number | null; quoteId: number | null; orderRef: string | null; orderName: string | null;
  quoteNumber: string | null; quoteClient: string | null; quoteStatus: string | null;
};

const fmt = (d: string, loc: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function ReminderList({ rows, today, showTarget = true, testid = "reminder-list" }: { rows: ReminderView[]; today: string; showTarget?: boolean; testid?: string }) {
  const t = useT();
  const loc = useDateLocale();
  const { run, pending } = useAction();
  const confirm = useConfirm();
  return (
    <ul className="divide-y divide-[var(--line)]" data-testid={testid}>
      {rows.map((r) => {
        const late = !r.doneAt && r.dueOn < today;
        return (
          <li key={r.id} className="py-3 flex flex-wrap items-start gap-3" data-reminder={r.id}>
            <button type="button" role="checkbox" aria-checked={!!r.doneAt} aria-label={t(r.doneAt ? "Mark as not done" : "Mark as done")} disabled={pending} data-testid="reminder-done"
              onClick={() => run(() => setReminderDone({ id: r.id, done: !r.doneAt }), r.doneAt ? "Reminder reopened." : "Done.")}
              className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${r.doneAt ? "border-[var(--accent)] bg-[var(--accent-strong)] text-[var(--on-accent)]" : "border-[var(--line)] hover:border-[var(--accent)]"}`}>
              {r.doneAt && <span aria-hidden className="text-[12px] leading-none">✓</span>}
            </button>
            <div className="min-w-0 flex-1">
              <p className={`flex flex-wrap items-center gap-2 text-[14px] ${r.doneAt ? "text-[var(--muted)] line-through" : ""}`}>
                <span className={`tabular-nums capitalize ${late ? "text-[var(--danger)] font-medium" : ""}`}>{fmt(r.dueOn, loc)}</span>
                {late && <Badge tone="danger">{t("Overdue")}</Badge>}
                {r.auto && <Badge tone="info">{t("Suggested")}</Badge>}
              </p>
              <p className={`mt-0.5 break-words ${r.doneAt ? "text-[var(--muted)]" : ""}`}>
                {r.note || (r.auto ? t("Quote sent without an answer: follow up with the client.") : "")}
              </p>
              {showTarget && (r.quoteId || r.orderId) && (
                <p className="mt-1 flex flex-wrap gap-x-3 text-[13px]">
                  {r.quoteId && <Link className="admin-link" href={`/admin/quotes/${r.quoteId}`}>{t("Quote")} {r.quoteNumber} · {r.quoteClient}</Link>}
                  {r.orderId && <Link className="admin-link" href={`/admin/orders/${r.orderId}`}>{t("Request")} {r.orderRef} · {r.orderName}</Link>}
                  {r.orderId && !r.doneAt && <Link className="admin-link" href={`/admin/orders/${r.orderId}#reply`}>{t("Reply with a template")} →</Link>}
                </p>
              )}
            </div>
            {!r.doneAt && (
              <div className="flex flex-wrap gap-1">
                <Button variant="ghost" className="!h-8 !px-2 text-[13px]" disabled={pending} data-testid="reminder-tomorrow" onClick={() => run(() => postponeReminder({ id: r.id, days: 1, dueOn: null }), "Postponed.")}>{t("Tomorrow")}</Button>
                <Button variant="ghost" className="!h-8 !px-2 text-[13px]" disabled={pending} data-testid="reminder-week" onClick={() => run(() => postponeReminder({ id: r.id, days: 7, dueOn: null }), "Postponed.")}>{t("+1 week")}</Button>
              </div>
            )}
            <Button variant="ghost" className="!h-8 !px-2 text-[13px] text-[var(--danger)]" disabled={pending} aria-label={t("Delete")} data-testid="reminder-delete"
              onClick={async () => { if (await confirm("Delete this reminder?")) run(() => deleteReminder({ id: r.id }), "Reminder deleted."); }}>×</Button>
          </li>
        );
      })}
    </ul>
  );
}

export function AddReminder({ orderId = null, quoteId = null, defaultDate, compact = false }: { orderId?: number | null; quoteId?: number | null; defaultDate: string; compact?: boolean }) {
  const [v, setV] = useState({ dueOn: defaultDate, note: "" });
  const { run, pending, fields } = useAction();
  return (
    <form className={`grid gap-3 items-end ${compact ? "" : "sm:grid-cols-[170px_1fr_auto]"}`} data-testid="add-reminder"
      onSubmit={(e) => { e.preventDefault(); run(() => addReminder({ ...v, orderId, quoteId }), "Reminder added.", (r) => r.ok && setV({ dueOn: defaultDate, note: "" })); }}>
      <Field label="Date" error={fields.dueOn}><Input type="date" required value={v.dueOn} onChange={(e) => setV({ ...v, dueOn: e.target.value })} data-testid="reminder-date" /></Field>
      <Field label="What to do" error={fields.note}><Input value={v.note} maxLength={500} onChange={(e) => setV({ ...v, note: e.target.value })} data-testid="reminder-note" /></Field>
      <div><Button type="submit" disabled={pending} data-testid="reminder-add">Add a reminder</Button></div>
    </form>
  );
}

export function ReminderSettingsForm({ initial }: { initial: ReminderSettings }) {
  const [v, setV] = useState(initial);
  const { run, pending } = useAction();
  const t = useT();
  return (
    <div className="grid gap-5" data-testid="reminder-settings">
      <Field label="Suggest a follow-up after an unanswered quote" hint="A reminder is added for you when a sent quote has no answer after this many days.">
        <Select value={v.quoteFollowUpDays} onChange={(e) => setV({ ...v, quoteFollowUpDays: Number(e.target.value) })} className="max-w-[220px]" data-testid="reminder-days">
          <option value={0}>{t("Never")}</option>
          {[2, 3, 5, 7, 10, 14].map((n) => <option key={n} value={n}>{t("{n} days", { n })}</option>)}
        </Select>
      </Field>
      <Toggle checked={v.recapEmail} onChange={(recapEmail) => setV({ ...v, recapEmail })} label="Email me a recap in the morning when follow-ups are due (Madagascar time)" />
      <div><Button disabled={pending} onClick={() => run(() => saveReminderSettings(v), "Settings saved.")}>{pending ? "Saving…" : "Save"}</Button></div>
    </div>
  );
}

export function ReminderNoteHint() {
  const t = useT();
  return <p className="text-[13px] text-[var(--muted)] mt-2">{t("Reminders are for you only: nothing is ever sent to the client automatically.")}</p>;
}
