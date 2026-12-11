"use client";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CatalogService, CatalogView } from "@/lib/data";
import { pick } from "@/i18n/config";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { orderSchema, fieldErrors } from "@/lib/orderSchema";
import { errText, isDemo, submitJson } from "@/lib/submit";
import { visitorId } from "@/lib/consent";
import { trackInterest } from "@/components/layout/Analytics";
import { formatMoney, waLink } from "@/lib/format";
import { Price, isQuote } from "@/components/ui/Price";
import { ease, easeOut } from "@/lib/motion";

type Form = {
  categoryId: number | null; serviceIds: number[]; description: string; specifications: string;
  deadline: string; budget: string; name: string; email: string; phone: string; company: string; website: string;
};
const empty: Form = { categoryId: null, serviceIds: [], description: "", specifications: "", deadline: "", budget: "", name: "", email: "", phone: "", company: "", website: "" };

/** Fields validated on each step. */
const STEP_FIELDS: (keyof Form)[][] = [["categoryId", "serviceIds"], ["description", "specifications"], ["deadline", "budget"], ["name", "email", "phone", "company"], []];

export function OrderWizard({ catalog }: { catalog: CatalogView }) {
  const { t, locale, data } = useSite();
  const href = useHref();
  const o = t.order;
  const params = useSearchParams();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [f, setF] = useState<Form>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [formError, setFormError] = useState("");
  const [ref, setRef] = useState("");
  const top = useRef<HTMLDivElement>(null);

  const services = useMemo(() => {
    const m = new Map<number, CatalogService>();
    catalog.forEach((c) => [...c.subs.flatMap((s) => s.services), ...c.loose].forEach((s) => m.set(s.id, s)));
    return m;
  }, [catalog]);

  // Preselect from ?service= or ?category= (links on the services page)
  useEffect(() => {
    const sid = Number(params.get("service"));
    const cslug = params.get("category");
    if (sid && services.has(sid)) {
      const s = services.get(sid)!;
      setF((x) => ({ ...x, categoryId: s.categoryId, serviceIds: [sid] }));
    } else if (cslug) {
      const c = catalog.find((x) => x.slug === cslug);
      if (c) setF((x) => ({ ...x, categoryId: c.id }));
    }
  }, [params, services, catalog]);

  const cat = catalog.find((c) => c.id === f.categoryId) ?? null;
  const picked = f.serviceIds.map((id) => services.get(id)).filter(Boolean) as CatalogService[];
  // prices come from the server for this visitor's market; the server computes them again when the order is sent
  const priced = picked.filter((s) => !isQuote(s));
  const total = priced.reduce((n, s) => n + (s.price ?? 0), 0);
  const totalBefore = priced.reduce((n, s) => n + (s.originalPrice ?? s.price ?? 0), 0);
  const anyQuote = picked.some((s) => s.price == null || s.priceMode === "quote" || s.priceMode === "from");

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  function validate(fields: (keyof Form)[]) {
    const r = orderSchema.safeParse({ ...f, categoryId: f.categoryId ?? 0, locale });
    const mine = r.success ? {} : Object.fromEntries(Object.entries(fieldErrors(r.error)).filter(([k]) => fields.includes(k as keyof Form)));
    setErrors(mine);
    return mine;
  }
  const ok = (e: Record<string, string>) => Object.keys(e).length === 0;

  const go = (n: number) => {
    setDir(n > step ? 1 : -1);
    setStep(n);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const next = () => { if (ok(validate(STEP_FIELDS[step]))) go(step + 1); };

  async function submit() {
    const errs = validate(STEP_FIELDS.flat());
    if (!ok(errs)) {
      const first = STEP_FIELDS.findIndex((fs) => fs.some((k) => errs[k]));
      if (first >= 0) go(first);
      return;
    }
    setState("sending");
    setFormError("");
    const res = await submitJson("/api/orders", { ...f, locale, visitorId: visitorId() ?? undefined });
    if (res.ok) {
      setRef(res.ref ?? "");
      setState("sent");
    } else {
      setState("idle");
      if (res.fields) setErrors(res.fields);
      setFormError(errText(res.error ?? "generic", o.errors));
    }
  }

  const err = (k: keyof Form) => (errors[k] ? <p className="err" role="alert">{errText(errors[k], o.errors)}</p> : null);
  const [tomorrow] = useState(() => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
  const wa = data.socials.whatsapp;

  if (state === "sent") {
    const waText = locale === "fr" ? `Bonjour, je vous contacte au sujet de ma demande ${ref}.` : `Hello, I'm following up on my request ${ref}.`;
    return (
      <motion.div className="wrap pb-32 max-w-3xl" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: easeOut }}>
        <h2 className="display mb-8">{o.done}</h2>
        <p className="lead text-[var(--muted)] mb-10">{o.doneText.replace("{ref}", ref)}</p>
        <div className="flex flex-wrap gap-4">
          {wa && <a href={waLink(wa, waText)} target="_blank" rel="noopener noreferrer" className="btn btn-solid">{o.followWhatsapp} ↗</a>}
          <button className="btn" onClick={() => { setF(empty); setStep(0); setState("idle"); }}>{o.newOrder}</button>
        </div>
        {isDemo && <p className="label mt-6">{o.demo}</p>}
      </motion.div>
    );
  }

  return (
    <div ref={top} className="wrap pb-32 scroll-mt-24">
      {/* progress */}
      <ol className="grid grid-cols-5 gap-2 mb-14" aria-label={o.title}>
        {o.steps.map((label, i) => (
          <li key={label} className="text-[13px]">
            <button
              type="button"
              disabled={i > step}
              onClick={() => i < step && go(i)}
              aria-current={i === step ? "step" : undefined}
              className="w-full text-left disabled:cursor-default"
            >
              <span className="block h-[3px] bg-[var(--line)] mb-3 overflow-hidden">
                <motion.span className="block h-full bg-[var(--accent)]" initial={false} animate={{ width: i <= step ? "100%" : "0%" }} transition={{ duration: 0.6, ease }} />
              </span>
              <span className={`hidden sm:inline ${i === step ? "text-[var(--ink)]" : "text-[var(--muted)]"}`}>0{i + 1} {label}</span>
              <span className={`sm:hidden ${i === step ? "text-[var(--ink)]" : "text-[var(--muted)]"}`}>0{i + 1}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-8 relative">
          <AnimatePresence mode="wait" custom={dir}>
            <motion.div
              key={step}
              custom={dir}
              initial={{ opacity: 0, x: dir * 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -40 }}
              transition={{ duration: 0.45, ease: easeOut }}
            >
              {step === 0 && (
                <fieldset>
                  <legend className="h3 mb-8">{o.category}</legend>
                  <div className="grid gap-3 sm:grid-cols-2 mb-12">
                    {catalog.map((c, i) => (
                      <button
                        key={c.id}
                        type="button"
                        aria-pressed={f.categoryId === c.id}
                        onClick={() => { set("categoryId", c.id); if (f.categoryId !== c.id) { set("serviceIds", []); trackInterest(c.titleEn ?? String(c.id)); } }}
                        className={`text-left p-5 border transition-colors ${f.categoryId === c.id ? "border-[var(--accent)] bg-[var(--bg-2)]" : "border-[var(--line)] hover:border-[var(--ink)]"}`}
                      >
                        <span className="label">0{i + 1}</span>
                        <span className="block text-[20px] font-medium tracking-[-0.02em] mt-1">{pick(locale, c.titleEn, c.titleFr)}</span>
                      </button>
                    ))}
                  </div>
                  {err("categoryId")}
                  {cat && (
                    <div>
                      <p className="h3 mb-1">{o.service}</p>
                      <p className="label mb-6">{o.serviceHint}</p>
                      {[...cat.subs.filter((s) => s.services.length).map((s) => ({ id: s.id, title: pick(locale, s.titleEn, s.titleFr), list: s.services })),
                        ...(cat.loose.length ? [{ id: 0, title: cat.subs.length ? t.services.other : "", list: cat.loose }] : [])].map((g) => (
                        <div key={g.id} className="mb-8">
                          {g.title && <p className="font-medium mb-3">{g.title}</p>}
                          <ul className="grid gap-2 sm:grid-cols-2">
                            {g.list.map((s) => {
                              const on = f.serviceIds.includes(s.id);
                              return (
                                <li key={s.id}>
                                  <label className={`flex items-start gap-3 p-4 border cursor-pointer transition-colors h-full ${on ? "border-[var(--accent)] bg-[var(--bg-2)]" : "border-[var(--line)] hover:border-[var(--ink)]"}`}>
                                    <input
                                      type="checkbox"
                                      className="mt-1 h-4 w-4 accent-[var(--accent)]"
                                      checked={on}
                                      onChange={() => set("serviceIds", on ? f.serviceIds.filter((x) => x !== s.id) : [...f.serviceIds, s.id])}
                                    />
                                    <span className="flex-1">
                                      <span className="block">{pick(locale, s.nameEn, s.nameFr)}</span>
                                      <span className="label block"><Price s={s} size="sm" showEnd={false} className="!items-start [&_*]:!justify-start" /></span>
                                    </span>
                                  </label>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      ))}
                      {err("serviceIds")}
                    </div>
                  )}
                </fieldset>
              )}

              {step === 1 && (
                <div className="grid gap-10">
                  <label className="grid gap-2">
                    <span className="h3">{o.description} *</span>
                    <span className="label">{o.descriptionHint}</span>
                    <textarea className="field min-h-[180px]" value={f.description} onChange={(e) => set("description", e.target.value)} aria-invalid={!!errors.description} maxLength={5000} />
                    {err("description")}
                  </label>
                  <label className="grid gap-2">
                    <span className="h3">{o.specs}</span>
                    <span className="label">{o.specsHint}</span>
                    <textarea className="field" value={f.specifications} onChange={(e) => set("specifications", e.target.value)} maxLength={5000} />
                  </label>
                </div>
              )}

              {step === 2 && (
                <div className="grid gap-10 sm:grid-cols-2">
                  <label className="grid gap-2 content-start">
                    <span className="h3">{o.deadline}</span>
                    <input type="date" min={tomorrow} className="field" value={f.deadline} onChange={(e) => set("deadline", e.target.value)} aria-invalid={!!errors.deadline} />
                    {err("deadline")}
                  </label>
                  <label className="grid gap-2 content-start">
                    <span className="h3">{o.budget}</span>
                    <input className="field" value={f.budget} onChange={(e) => set("budget", e.target.value)} placeholder={o.budgetHint} maxLength={200} />
                    <span className="label">{o.budgetHint}</span>
                  </label>
                </div>
              )}

              {step === 3 && (
                <div className="grid gap-8 sm:grid-cols-2">
                  <label className="grid gap-1">
                    <span className="label">{o.name} *</span>
                    <input className="field" autoComplete="name" value={f.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} />
                    {err("name")}
                  </label>
                  <label className="grid gap-1">
                    <span className="label">{o.email} *</span>
                    <input className="field" type="email" autoComplete="email" value={f.email} onChange={(e) => set("email", e.target.value)} aria-invalid={!!errors.email} />
                    {err("email")}
                  </label>
                  <label className="grid gap-1">
                    <span className="label">{o.phone}</span>
                    <input className="field" type="tel" autoComplete="tel" value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+261…" />
                    <span className="label">{o.phoneHint}</span>
                  </label>
                  <label className="grid gap-1">
                    <span className="label">{o.company}</span>
                    <input className="field" autoComplete="organization" value={f.company} onChange={(e) => set("company", e.target.value)} />
                  </label>
                  <input className="hidden" tabIndex={-1} autoComplete="off" aria-hidden value={f.website} onChange={(e) => set("website", e.target.value)} />
                  <p className="label sm:col-span-2 max-w-2xl normal-case">
                    {o.privacyNote} <Link href={href("/privacy")} className="underline">{o.privacyLink}</Link>
                  </p>
                </div>
              )}

              {step === 4 && (
                <div>
                  <h2 className="h3 mb-8">{o.review}</h2>
                  <dl className="grid gap-0">
                    {[
                      [o.steps[0], 0, cat ? `${pick(locale, cat.titleEn, cat.titleFr)}: ${picked.map((s) => pick(locale, s.nameEn, s.nameFr)).join(", ")}` : ""],
                      [o.description, 1, f.description],
                      [o.specs, 1, f.specifications || o.none],
                      [o.deadline, 2, f.deadline ? new Date(f.deadline + "T00:00:00").toLocaleDateString(locale === "fr" ? "fr-FR" : "en-US", { dateStyle: "long" }) : o.none],
                      [o.budget, 2, f.budget || o.none],
                      [o.steps[3], 3, [f.name, f.email, f.phone, f.company].filter(Boolean).join(" · ")],
                    ].map(([k, s, v]) => (
                      <div key={String(k)} className="rule py-5 grid grid-cols-[1fr_auto] gap-4">
                        <div>
                          <dt className="label mb-1">{k}</dt>
                          <dd className="whitespace-pre-wrap break-words">{v}</dd>
                        </div>
                        <button type="button" className="label underline underline-offset-4 h-fit hover:text-[var(--ink)]" onClick={() => go(Number(s))}>{o.edit}</button>
                      </div>
                    ))}
                  </dl>
                  {formError && <p className="err mt-6" role="alert">{formError}</p>}
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="flex flex-wrap items-center gap-4 mt-12">
            {step > 0 && <button type="button" className="btn" onClick={() => go(step - 1)}>← {o.back}</button>}
            {step < 4 ? (
              <button type="button" className="btn btn-solid" onClick={next}>{o.next} →</button>
            ) : (
              <button type="button" className="btn btn-solid" onClick={submit} disabled={state === "sending"}>
                {state === "sending" ? o.sending : o.submit}
              </button>
            )}
          </div>
        </div>

        {/* summary */}
        <aside className="lg:col-span-4">
          <div className="lg:sticky lg:top-28 bg-[var(--bg-2)] p-6 md:p-8">
            <p className="label mb-4">{o.title}</p>
            {picked.length === 0 ? (
              <p className="text-[var(--muted)]">{o.service}</p>
            ) : (
              <ul className="mb-6">
                {picked.map((s) => (
                  <li key={s.id} className="flex justify-between gap-4 py-2 rule first:border-0">
                    <span>{pick(locale, s.nameEn, s.nameFr)}</span>
                    <span className="label pt-0.5 text-right"><Price s={s} size="sm" className="!items-end" /></span>
                  </li>
                ))}
              </ul>
            )}
            {priced.length > 0 && (
              <div className="rule pt-4 flex justify-between items-baseline">
                <span className="label">{o.total}</span>
                <span className="text-right">
                  {totalBefore > total && <del className="block text-[14px] text-[var(--muted)] tabular-nums" data-total-before>{formatMoney(totalBefore, data.market.currency, locale)}</del>}
                  <span className="text-[24px] font-semibold tabular-nums" data-total>{formatMoney(total, data.market.currency, locale)}</span>
                </span>
              </div>
            )}
            {picked.length > 0 && anyQuote && <p className="label mt-4">{o.quoteNote}</p>}
            <p className="label mt-6">
              <Link href={href("/services")} className="underline underline-offset-4">{t.nav.services}</Link>
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
