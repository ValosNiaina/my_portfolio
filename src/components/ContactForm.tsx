"use client";
import { useState } from "react";
import { useSite } from "@/components/providers/SiteProvider";
import { contactSchema, fieldErrors } from "@/lib/orderSchema";
import { errText, isDemo, submitJson } from "@/lib/submit";

export function ContactForm() {
  const { t, locale } = useSite();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formErr, setFormErr] = useState("");
  const e = t.order.errors;
  if (state === "sent")
    return (
      <div>
        <p className="h2 mb-4">{t.form.sent}</p>
        <p className="lead text-[var(--muted)]">{t.form.sentText}</p>
        {isDemo && <p className="label mt-4">{t.order.demo}</p>}
      </div>
    );
  return (
    <form
      className="grid gap-8"
      noValidate
      onSubmit={async (ev) => {
        ev.preventDefault();
        const body = { ...Object.fromEntries(new FormData(ev.currentTarget)), locale };
        const r = contactSchema.safeParse(body);
        if (!r.success) { setErrors(fieldErrors(r.error)); return; }
        setErrors({}); setFormErr(""); setState("sending");
        const res = await submitJson("/api/contact", body);
        if (res.ok) setState("sent");
        else { setState("idle"); setErrors(res.fields ?? {}); setFormErr(errText(res.error ?? "generic", e)); }
      }}
    >
      <label className="grid gap-1"><span className="label">01 · {t.form.name} *</span>
        <input name="name" className="field" autoComplete="name" aria-invalid={!!errors.name} />
        {errors.name && <span className="err">{errText(errors.name, e)}</span>}</label>
      <label className="grid gap-1"><span className="label">02 · {t.form.email} *</span>
        <input type="email" name="email" className="field" autoComplete="email" aria-invalid={!!errors.email} />
        {errors.email && <span className="err">{errText(errors.email, e)}</span>}</label>
      <label className="grid gap-1"><span className="label">03 · {t.form.message} *</span>
        <textarea name="message" className="field" aria-invalid={!!errors.message} />
        {errors.message && <span className="err">{errText(errors.message, e)}</span>}</label>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="flex flex-wrap items-center gap-6">
        <button className="btn btn-solid" disabled={state === "sending"}>{state === "sending" ? t.form.sending : t.form.send} →</button>
        {formErr && <p className="err" role="alert">{formErr}</p>}
      </div>
    </form>
  );
}
