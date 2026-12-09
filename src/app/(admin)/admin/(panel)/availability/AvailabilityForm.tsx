"use client";
import { useState } from "react";
import type { Availability } from "@/content/defaults";
import { saveAvailability } from "@/lib/admin/settings-actions";
import { Bilingual, Button, Card, Field, Select, useAction } from "@/components/admin/ui";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function AvailabilityForm({ initial }: { initial: Availability }) {
  const [a, setA] = useState(initial);
  const { run, pending, fields } = useAction();
  const [years] = useState(() => { const y = new Date().getFullYear(); return [y, y + 1, y + 2]; });
  return (
    <Card>
      <div className="grid gap-6 max-w-3xl">
        <fieldset className="grid gap-2">
          <legend className="text-[13px] font-medium mb-2">Status</legend>
          <div className="flex flex-wrap gap-2">
            {(["available", "busy", "unavailable"] as const).map((s) => (
              <button key={s} type="button" aria-pressed={a.status === s} onClick={() => setA({ ...a, status: s })}
                className={`rounded-full border px-4 py-2 text-[14px] capitalize ${a.status === s ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]" : "border-[var(--line)]"}`}>{s}</button>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Booking from (month)" error={fields.month}>
            <Select value={a.month ?? ""} onChange={(e) => setA({ ...a, month: e.target.value ? Number(e.target.value) : null })}>
              <option value="">— Not set —</option>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </Select>
          </Field>
          <Field label="Booking from (year)" error={fields.year}>
            <Select value={a.year ?? ""} onChange={(e) => setA({ ...a, year: e.target.value ? Number(e.target.value) : null })}>
              <option value="">— Not set —</option>
              {[...new Set([...(a.year ? [a.year] : []), ...years])].sort().map((y) => <option key={y} value={y}>{y}</option>)}
            </Select>
          </Field>
        </div>
        <Bilingual label="Message" en={a.messageEn} fr={a.messageFr} onEn={(v) => setA({ ...a, messageEn: v })} onFr={(v) => setA({ ...a, messageFr: v })}
          hint="Leave empty to use the default message for the status." />
        <div><Button disabled={pending} onClick={() => run(() => saveAvailability(a), "Availability updated.")}>{pending ? "Saving…" : "Save"}</Button></div>
      </div>
    </Card>
  );
}
