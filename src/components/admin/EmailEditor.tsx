"use client";
import { useRef } from "react";
import { renderTemplate, unknownVariables, VARIABLES, type Vars } from "@/lib/email-templates-core";
import { Field, Input, Textarea, useT } from "@/components/admin/ui";

/**
 * Subject + text of one email in one language, with clickable {variables}
 * and a live preview filled with `vars` (the real request, or example values).
 */
export function EmailEditor({ lang, subject, body, onSubject, onBody, vars, errors = {}, previewNote, quoteVars = true, bookingVars = true, reviewVars = true, subscriptionVars = true }: {
  lang: "en" | "fr"; subject: string; body: string; onSubject: (v: string) => void; onBody: (v: string) => void;
  vars: Vars; errors?: { subject?: string; body?: string }; previewNote?: string; quoteVars?: boolean; bookingVars?: boolean; reviewVars?: boolean; subscriptionVars?: boolean;
}) {
  const t = useT();
  const area = useRef<HTMLTextAreaElement>(null);
  const insert = (key: string) => {
    const name = lang === "fr" ? VARIABLES.find((v) => v.key === key)!.fr : key;
    const el = area.current;
    const tag = `{${name}}`;
    if (!el) return onBody(body + tag);
    const a = el.selectionStart ?? body.length, b = el.selectionEnd ?? body.length;
    onBody(body.slice(0, a) + tag + body.slice(b));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + tag.length, a + tag.length); });
  };
  const unknown = unknownVariables(subject + "\n" + body);
  return (
    <div className="grid gap-4 xl:grid-cols-2" data-testid="email-editor">
      <div className="grid gap-4 content-start min-w-0">
        <Field label="Subject" error={errors.subject}><Input lang={lang} value={subject} onChange={(e) => onSubject(e.target.value)} aria-invalid={!!errors.subject} /></Field>
        <Field label="Email text" error={errors.body} hint="Plain text. Leave a blank line between paragraphs.">
          <Textarea ref={area} lang={lang} rows={12} value={body} onChange={(e) => onBody(e.target.value)} aria-invalid={!!errors.body} />
        </Field>
        <div>
          <p className="text-[12px] text-[var(--muted)] mb-2">{t("Insert a variable:")}</p>
          <div className="flex flex-wrap gap-1.5" data-testid="variables">
            {VARIABLES.filter((v) => (quoteVars || !("quote" in v)) && (bookingVars || !("booking" in v)) && (reviewVars || !("review" in v)) && (subscriptionVars || !("subscription" in v))).map((v) => (
              <button key={v.key} type="button" title={t(v.label)} onClick={() => insert(v.key)}
                className="h-7 px-2.5 rounded-full border border-[var(--line)] text-[12px] font-mono hover:border-[var(--accent)]">
                {`{${lang === "fr" ? v.fr : v.key}}`}
              </button>
            ))}
          </div>
          {unknown.length > 0 && <p className="text-[12px] text-[var(--danger-text)] mt-2" data-testid="unknown-vars">{t("Unknown variables (sent as written):")} {unknown.map((u) => `{${u}}`).join(", ")}</p>}
        </div>
      </div>
      <div className="min-w-0">
        <p className="text-[12px] text-[var(--muted)] mb-2">{t("Preview")}{previewNote ? ` · ${t(previewNote)}` : ""}</p>
        <div className="rounded-xl border border-[var(--line)] bg-[#f3f1eb] text-[#0d0d0c] p-5" data-testid="email-preview">
          <p className="font-semibold mb-4 break-words">{renderTemplate(subject, vars) || "—"}</p>
          <div className="text-[14px] leading-relaxed whitespace-pre-wrap break-words">{renderTemplate(body, vars)}</div>
        </div>
      </div>
    </div>
  );
}
