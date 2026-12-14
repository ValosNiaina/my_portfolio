"use client";
import { useState } from "react";
import { useSite } from "@/components/providers/SiteProvider";
import { RevealText } from "@/components/ui/RevealText";
import { SectionHead } from "@/components/ui/Section";
import { fieldErrors, subscribeSchema } from "@/lib/orderSchema";
import { errText, submitJson } from "@/lib/submit";

export type PlanCardView = { id: number; name: string; description: string; features: string[]; requestsPerMonth: number | null; price: string | null };

/** Monthly design plans (only when the owner published at least one). Choosing one sends a request; nothing is paid online. */
export function Plans({ plans }: { plans: PlanCardView[] }) {
  const { t, locale } = useSite();
  const p = t.plans;
  const e = t.order.errors;
  const [open, setOpen] = useState<number | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formErr, setFormErr] = useState("");
  const [sentPlan, setSentPlan] = useState("");
  if (!plans.length) return null;
  const chosen = plans.find((x) => x.id === open);
  return (
    <section className="section wrap scroll-mt-24" id="plans" data-testid="plans">
      <SectionHead label={p.label}><RevealText lines={p.title} className="h2" /></SectionHead>
      <p className="lead text-[var(--muted)] max-w-[52ch] mb-12">{p.intro}</p>
      {state === "sent" ? (
        <div className="rounded-[20px] border border-[var(--line)] p-8" role="status" data-testid="plans-sent">
          <p className="h2 mb-4">{p.sent.replace("{plan}", sentPlan)}</p>
          <p className="lead text-[var(--muted)]">{p.sentText}</p>
        </div>
      ) : (
        <>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {plans.map((x) => (
              <li key={x.id} className={`rounded-[20px] border p-6 md:p-8 flex flex-col gap-5 ${open === x.id ? "border-[var(--accent-text)]" : "border-[var(--line)]"}`} data-plan={x.id}>
                <div>
                  <h3 className="text-[26px] font-medium tracking-[-0.02em]">{x.name}</h3>
                  {x.description && <p className="text-[var(--muted)] mt-2">{x.description}</p>}
                </div>
                <p className="text-[32px] font-medium tracking-[-0.02em]" data-testid="plan-price">
                  {x.price ? <>{x.price} <span className="text-[16px] text-[var(--muted)]">{p.perMonth}</span></> : <span className="text-[20px]">{p.onRequest}</span>}
                </p>
                {(x.requestsPerMonth || x.features.length > 0) && (
                  <ul className="grid gap-2 text-[16px]">
                    {x.requestsPerMonth && <li className="flex gap-3"><span className="text-[var(--accent-text)]" aria-hidden>✓</span>{p.requests.replace("{n}", String(x.requestsPerMonth))}</li>}
                    {x.features.map((f, i) => <li key={i} className="flex gap-3"><span className="text-[var(--accent-text)]" aria-hidden>✓</span>{f}</li>)}
                  </ul>
                )}
                <button type="button" className="btn btn-solid mt-auto self-start" onClick={() => { setOpen(x.id); setErrors({}); setFormErr(""); }} aria-expanded={open === x.id} data-testid="plan-choose">{p.choose} →</button>
              </li>
            ))}
          </ul>
          {chosen && (
            <form className="grid gap-8 mt-10 max-w-[720px]" noValidate data-testid="plan-form"
              onSubmit={async (ev) => {
                ev.preventDefault();
                const body = { ...Object.fromEntries(new FormData(ev.currentTarget)), planId: chosen.id, locale };
                const r = subscribeSchema.safeParse(body);
                if (!r.success) { setErrors(fieldErrors(r.error)); return; }
                setErrors({}); setFormErr(""); setState("sending");
                const res = await submitJson("/api/subscribe", body);
                if (res.ok) { setSentPlan(chosen.name); setState("sent"); }
                else { setState("idle"); setErrors(res.fields ?? {}); setFormErr(errText(res.error ?? "generic", e)); }
              }}>
              <p className="label">{p.plan} · <span className="text-[var(--ink)]">{chosen.name}</span>{chosen.price ? ` · ${chosen.price} ${p.perMonth}` : ""}</p>
              <label className="grid gap-1"><span className="label">01 · {t.form.name} *</span>
                <input name="name" className="field" autoComplete="name" aria-invalid={!!errors.name} />
                {errors.name && <span className="err">{errText(errors.name, e)}</span>}</label>
              <label className="grid gap-1"><span className="label">02 · {t.form.email} *</span>
                <input type="email" name="email" className="field" autoComplete="email" aria-invalid={!!errors.email} />
                {errors.email && <span className="err">{errText(errors.email, e)}</span>}</label>
              <label className="grid gap-1"><span className="label">03 · {p.company}</span>
                <input name="company" className="field" autoComplete="organization" /></label>
              <label className="grid gap-1"><span className="label">04 · {p.message}</span>
                <textarea name="message" className="field" /></label>
              <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
              <div className="flex flex-wrap items-center gap-6">
                <button className="btn btn-solid" disabled={state === "sending"} data-testid="plan-send">{state === "sending" ? p.sending : p.send} →</button>
                <button type="button" className="label underline underline-offset-4" onClick={() => setOpen(null)}>{p.cancel}</button>
                {formErr && <p className="err" role="alert">{formErr}</p>}
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}
