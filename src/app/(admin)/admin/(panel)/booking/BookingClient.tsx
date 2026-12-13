"use client";
import { useState } from "react";
import type { BookingSettings, BookingWindow } from "@/content/defaults";
import { cancelAppointment, confirmAppointment, markAppointmentDone, saveAppointmentNote, saveBookingSettings } from "@/lib/admin/booking-actions";
import { Bilingual, Button, Card, Field, Input, Select, Textarea, Toggle, useAction, useConfirm, useDateLocale, useT, useToast } from "@/components/admin/ui";

const DAYS = ["1", "2", "3", "4", "5", "6", "7"] as const;

export function BookingSettingsForm({ initial }: { initial: BookingSettings }) {
  const [v, setV] = useState<BookingSettings>(initial);
  const [day, setDay] = useState("");
  const { run, pending, fields } = useAction();
  const t = useT();
  const loc = useDateLocale();
  const dayName = (d: string) => new Date(Date.UTC(2024, 0, Number(d))).toLocaleDateString(loc, { weekday: "long", timeZone: "UTC" }); // 2024-01-01 was a Monday
  const setDayList = (d: string, list: BookingWindow[]) => setV({ ...v, hours: { ...v.hours, [d]: list } });
  const num = (k: "duration" | "buffer" | "noticeHours" | "daysAhead", opts: number[], suffix: string) => (
    <Select value={v[k]} onChange={(e) => setV({ ...v, [k]: Number(e.target.value) })} data-testid={`booking-${k}`}>
      {[...new Set([...opts, v[k]])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n} {t(suffix)}</option>)}
    </Select>
  );
  return (
    <Card title="Booking settings">
      <div className="grid gap-6" data-testid="booking-settings">
        <Toggle checked={v.enabled} onChange={(enabled) => setV({ ...v, enabled })} label="Let visitors book a call on the website" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Call length">{num("duration", [15, 20, 30, 45, 60, 90], "min")}</Field>
          <Field label="Break between calls">{num("buffer", [0, 5, 10, 15, 30, 60], "min")}</Field>
          <Field label="Minimum notice">{num("noticeHours", [0, 2, 4, 12, 24, 48, 72], "h")}</Field>
          <Field label="Bookable up to">{num("daysAhead", [7, 14, 21, 30, 60, 90], "days ahead")}</Field>
        </div>
        <div>
          <p className="text-[14px] font-medium mb-1">{t("Opening hours (Madagascar time)")}</p>
          <p className="text-[13px] text-[var(--muted)] mb-3">{t("Visitors see these hours converted to their own time zone. Leave a day empty when you don't take calls.")}</p>
          <div className="grid gap-2" data-testid="booking-hours">
            {DAYS.map((d) => {
              const list = v.hours[d] ?? [];
              return (
                <div key={d} className="grid gap-2 sm:grid-cols-[140px_1fr] items-start border-t border-[var(--line)] pt-2" data-day={d}>
                  <p className="pt-2 capitalize text-[14px]">{dayName(d)}</p>
                  <div className="flex flex-wrap gap-2 items-center">
                    {list.length === 0 && <span className="text-[13px] text-[var(--muted)] pt-2">{t("Closed")}</span>}
                    {list.map((w, i) => (
                      <span key={i} className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-2 py-1">
                        <input type="time" step={300} aria-label={t("Start time")} value={w.start} className="bg-transparent text-[14px] tabular-nums" onChange={(e) => setDayList(d, list.map((x, k) => (k === i ? { ...x, start: e.target.value } : x)))} />
                        <span aria-hidden>–</span>
                        <input type="time" step={300} aria-label={t("End time")} value={w.end} className="bg-transparent text-[14px] tabular-nums" onChange={(e) => setDayList(d, list.map((x, k) => (k === i ? { ...x, end: e.target.value } : x)))} />
                        <button type="button" className="px-1 text-[var(--muted)] hover:text-[var(--danger)]" aria-label={t("Remove")} onClick={() => setDayList(d, list.filter((_, k) => k !== i))}>×</button>
                      </span>
                    ))}
                    <Button type="button" variant="ghost" className="!h-8 !px-2 text-[13px]" data-testid="add-window"
                      onClick={() => setDayList(d, [...list, list.length ? { start: "14:00", end: "17:00" } : { start: "09:00", end: "12:00" }])}>+ {t("Add hours")}</Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <Field label="Days off" hint="Holidays or days you are not available: no call can be booked on them.">
          <div className="grid gap-2">
            <div className="flex flex-wrap gap-2">
              <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="max-w-[200px]" data-testid="blocked-input" />
              <Button type="button" variant="ghost" disabled={!day} onClick={() => { setV({ ...v, blocked: [...new Set([...v.blocked, day])].sort() }); setDay(""); }}>Add</Button>
            </div>
            {v.blocked.length > 0 && (
              <div className="flex flex-wrap gap-2" data-testid="blocked-list">
                {v.blocked.map((b) => (
                  <span key={b} className="inline-flex items-center gap-1 rounded-full bg-[var(--soft)] text-[var(--soft-ink)] px-3 h-7 text-[13px] tabular-nums">
                    {new Date(`${b}T12:00:00Z`).toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}
                    <button type="button" aria-label={t("Remove")} onClick={() => setV({ ...v, blocked: v.blocked.filter((x) => x !== b) })}>×</button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </Field>
        <Bilingual label="How the call happens (optional)" multiline rows={3} en={v.meetingEn} fr={v.meetingFr}
          hint="Sent in the confirmation email and the calendar file. For example your video call link, or “I will call you on WhatsApp”. Only what you write here."
          onEn={(x) => setV({ ...v, meetingEn: x })} onFr={(x) => setV({ ...v, meetingFr: x })} />
        {fields.form && <p className="text-[var(--danger)] text-[14px]">{fields.form}</p>}
        <div><Button disabled={pending} data-testid="booking-save" onClick={() => run(() => saveBookingSettings(v), "Settings saved.")}>{pending ? "Saving…" : "Save"}</Button></div>
      </div>
    </Card>
  );
}

export function AppointmentActions({ id, status, future }: { id: number; status: string; future: boolean }) {
  const { run, pending } = useAction();
  const confirm = useConfirm();
  const toast = useToast();
  const t = useT();
  const done = (r: { ok: boolean; data?: unknown }) => { if (r.ok && typeof r.data === "string") toast("ok", t(r.data)); };
  return (
    <div className="flex flex-wrap gap-2">
      {status === "pending" && future && <Button className="!h-8 !px-3 text-[13px]" disabled={pending} data-testid="appt-confirm" onClick={() => run(() => confirmAppointment({ id }), "", done)}>Confirm</Button>}
      {(status === "pending" || status === "confirmed") && !future && <Button variant="ghost" className="!h-8 !px-3 text-[13px]" disabled={pending} data-testid="appt-done" onClick={() => run(() => markAppointmentDone({ id }), "Marked as done.")}>Mark as done</Button>}
      {(status === "pending" || status === "confirmed") && (
        <Button variant="ghost" className="!h-8 !px-3 text-[13px] text-[var(--danger)]" disabled={pending} data-testid="appt-cancel"
          onClick={async () => { if (await confirm(future ? "Cancel this call? The client gets the “Call cancelled” email (if email is configured)." : "Cancel this call?", "Cancel the call")) run(() => cancelAppointment({ id, email: future }), "", done); }}>
          Cancel
        </Button>
      )}
    </div>
  );
}

export function AppointmentNote({ id, initial }: { id: number; initial: string }) {
  const [note, setNote] = useState(initial);
  const { run, pending } = useAction();
  const t = useT();
  return (
    <div className="grid gap-2">
      <Textarea rows={2} value={note} maxLength={3000} placeholder={t("Private note")} aria-label={t("Private note")} onChange={(e) => setNote(e.target.value)} data-testid="appt-note" />
      {note !== initial && <div><Button variant="ghost" className="!h-8 !px-3 text-[13px]" disabled={pending} data-testid="appt-note-save" onClick={() => run(() => saveAppointmentNote({ id, note }), "Note saved.")}>Save the note</Button></div>}
    </div>
  );
}
