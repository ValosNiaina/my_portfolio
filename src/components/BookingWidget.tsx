"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSite } from "@/components/providers/SiteProvider";
import { bookingSchema, fieldErrors } from "@/lib/orderSchema";
import { errText, submitJson } from "@/lib/submit";

const MG = "Indian/Antananarivo";

/** Free slots come from the server (UTC); they are shown in the visitor's own time zone, with Madagascar time beside. */
export function BookingWidget({ duration }: { duration: number }) {
  const { t, locale } = useSite();
  const b = t.booking;
  const loc = locale === "fr" ? "fr-FR" : "en-GB";
  const [tz, setTz] = useState("");
  const [slots, setSlots] = useState<string[] | null>(null);
  const [day, setDay] = useState("");
  const [slot, setSlot] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formErr, setFormErr] = useState("");

  const load = useCallback(async () => {
    try {
      const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
      const r = await fetch(`${base}/api/booking/slots`, { cache: "no-store" }).then((x) => x.json());
      setSlots(Array.isArray(r.slots) ? r.slots : []);
    } catch { setSlots([]); }
  }, []);
  useEffect(() => {
    setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || MG);
    load();
  }, [load]);

  const days = useMemo(() => {
    const m = new Map<string, string[]>();
    if (!tz) return m;
    for (const s of slots ?? []) {
      const k = new Date(s).toLocaleDateString("en-CA", { timeZone: tz });
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return m;
  }, [slots, tz]);
  const current = day && days.has(day) ? day : [...days.keys()][0] ?? "";
  const time = (iso: string, z = tz) => new Date(iso).toLocaleTimeString(loc, { timeZone: z, hour: "2-digit", minute: "2-digit" });
  const longDate = (iso: string) => new Date(iso).toLocaleDateString(loc, { timeZone: tz, weekday: "long", day: "numeric", month: "long" });

  if (state === "sent")
    return (
      <div data-testid="booking-done">
        <p className="h2 mb-4">{b.done}</p>
        <p className="lead text-[var(--muted)]">{longDate(slot)} · {time(slot)}</p>
        <p className="lead text-[var(--muted)] mt-2">{b.doneText}</p>
      </div>
    );
  if (slots === null || !tz) return <p className="text-[var(--muted)]" aria-live="polite">{b.loading}</p>;
  if (slots.length === 0)
    return (
      <div data-testid="booking-none">
        <p className="lead text-[var(--muted)] mb-6">{b.none}</p>
        <Link href={`/${locale}/contact`} className="btn">{b.contact} →</Link>
      </div>
    );

  return (
    <div className="grid gap-10" data-testid="booking-widget">
      <p className="text-[14px] text-[var(--muted)]" data-testid="booking-tz">{b.tz.replace("{tz}", tz.replace(/_/g, " "))}</p>
      {!slot ? (
        <>
          <div>
            <p className="label mb-3">01 · {b.day}</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label={b.day}>
              {[...days.keys()].map((k) => {
                const d = new Date(`${k}T12:00:00Z`);
                return (
                  <button key={k} type="button" aria-pressed={k === current} onClick={() => setDay(k)} data-day={k}
                    className={`min-w-[76px] px-3 py-2 border text-center transition-colors ${k === current ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]" : "border-[var(--line)] hover:border-[var(--ink)]"}`}>
                    <span className="block text-[12px] uppercase tracking-wide opacity-70">{d.toLocaleDateString(loc, { weekday: "short", timeZone: "UTC" })}</span>
                    <span className="block text-[18px] tabular-nums">{d.toLocaleDateString(loc, { day: "numeric", month: "short", timeZone: "UTC" })}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="label mb-3">02 · {b.time}</p>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2" data-testid="booking-times">
              {(days.get(current) ?? []).map((s) => (
                <button key={s} type="button" data-slot={s} onClick={() => { setSlot(s); setFormErr(""); }}
                  title={tz !== MG ? b.mg.replace("{time}", time(s, MG)) : undefined}
                  className="py-2.5 border border-[var(--line)] hover:border-[var(--ink)] tabular-nums text-[16px]">{time(s)}</button>
              ))}
            </div>
          </div>
        </>
      ) : (
        <form className="grid gap-8" noValidate data-testid="booking-form"
          onSubmit={async (ev) => {
            ev.preventDefault();
            const body = { ...Object.fromEntries(new FormData(ev.currentTarget)), slot, locale, tz };
            const r = bookingSchema.safeParse(body);
            if (!r.success) { setErrors(fieldErrors(r.error)); return; }
            setErrors({}); setFormErr(""); setState("sending");
            const res = await submitJson("/api/booking", body);
            if (res.ok) { setState("sent"); return; }
            setState("idle");
            if (res.error === "taken") { setSlot(""); setFormErr(b.taken); load(); return; }
            setErrors(res.fields ?? {});
            setFormErr(res.error === "closed" ? b.closed : errText(res.error ?? "generic", t.order.errors));
          }}>
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-6">
            <div>
              <p className="label mb-2">{b.selected}</p>
              <p className="h3 capitalize" data-testid="booking-selected">{longDate(slot)} · {time(slot)}</p>
              <p className="text-[14px] text-[var(--muted)]">{duration} min{tz !== MG ? ` · ${b.mg.replace("{time}", time(slot, MG))}` : ""}</p>
            </div>
            <button type="button" className="btn" onClick={() => setSlot("")}>{b.change}</button>
          </div>
          <label className="grid gap-1"><span className="label">{t.form.name} *</span>
            <input name="name" className="field" autoComplete="name" aria-invalid={!!errors.name} />
            {errors.name && <span className="err">{errText(errors.name, t.order.errors)}</span>}</label>
          <label className="grid gap-1"><span className="label">{t.form.email} *</span>
            <input type="email" name="email" className="field" autoComplete="email" aria-invalid={!!errors.email} />
            {errors.email && <span className="err">{errText(errors.email, t.order.errors)}</span>}</label>
          <label className="grid gap-1"><span className="label">{b.topic}</span>
            <textarea name="topic" className="field" maxLength={1000} /></label>
          <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          <div className="flex flex-wrap items-center gap-6">
            <button className="btn btn-solid" disabled={state === "sending"}>{state === "sending" ? b.sending : b.send} →</button>
          </div>
        </form>
      )}
      {formErr && <p className="err" role="alert" data-testid="booking-error">{formErr}</p>}
    </div>
  );
}
