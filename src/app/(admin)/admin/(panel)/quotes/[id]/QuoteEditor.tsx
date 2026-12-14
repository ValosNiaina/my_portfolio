"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteQuote, getQuoteLink, markQuoteSent, reopenQuote, saveQuote, sendQuote, setQuoteDecision } from "@/lib/admin/quote-actions";
import { formatMinor, lineTotal, parseAmount, toInput, totals } from "@/lib/quote-core";
import type { Vars } from "@/lib/email-templates-core";
import { EmailEditor } from "@/components/admin/EmailEditor";
import { Badge, Button, Card, Field, Input, Select, Textarea, useAction, useConfirm, useT, useToast } from "@/components/admin/ui";
import { QUOTE_STATUS } from "../status";

type Q = {
  id: number; number: string; status: string; locale: "en" | "fr"; currency: string; clientName: string; clientEmail: string; clientCompany: string;
  title: string; intro: string; conditions: string; validUntil: string; discountPct: number; subtotal: number; discount: number; total: number; sentAt: string | null;
};
type LineIn = { label: string; details: string; quantity: number; unitPrice: number; discountPct: number; serviceId: number | null };
type Tpl = { id: number; name: string; subjectEn: string; subjectFr: string; bodyEn: string; bodyFr: string };
type Line = Omit<LineIn, "unitPrice"> & { unitPrice: string; key: number };

let k = 0;
export function QuoteEditor({ quote, lines: initialLines, mail }: { quote: Q; lines: LineIn[]; mail: { configured: boolean; vars: Vars; templates: Tpl[]; defaultTemplateId: number | null } }) {
  const [q, setQ] = useState(quote);
  const [lines, setLines] = useState<Line[]>(() => initialLines.map((l) => ({ ...l, unitPrice: toInput(l.unitPrice, quote.currency), key: k++ })));
  const [dirty, setDirty] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const tpl0 = mail.templates.find((x) => x.id === mail.defaultTemplateId) ?? mail.templates[0];
  const [tplId, setTplId] = useState<number | null>(tpl0?.id ?? null);
  const [subject, setSubject] = useState(tpl0 ? (quote.locale === "fr" ? tpl0.subjectFr : tpl0.subjectEn) : "");
  const [body, setBody] = useState(tpl0 ? (quote.locale === "fr" ? tpl0.bodyFr : tpl0.bodyEn) : "");
  const { run, pending, fields } = useAction();
  const confirm = useConfirm();
  const toast = useToast();
  const router = useRouter();
  const t = useT();
  const draft = q.status === "draft";
  const lang = q.locale;
  const money = (n: number) => formatMinor(n, q.currency, lang);

  const set = <K extends keyof Q>(key: K, v: Q[K]) => { setQ((x) => ({ ...x, [key]: v })); setDirty(true); };
  const setLine = (i: number, patch: Partial<Line>) => { setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l))); setDirty(true); };
  const live = useMemo(() => {
    const parsed = lines.map((l) => ({ ...l, unit: parseAmount(l.unitPrice, q.currency) }));
    const ok = parsed.map((l) => ({ quantity: l.quantity || 0, unitPrice: l.unit ?? 0, discountPct: l.discountPct || 0 }));
    return { parsed, ...totals(ok, q.discountPct || 0) };
  }, [lines, q.currency, q.discountPct]);

  const save = () => run(() => saveQuote({
    id: q.id, clientName: q.clientName, clientEmail: q.clientEmail, clientCompany: q.clientCompany, locale: q.locale, currency: q.currency,
    title: q.title, intro: q.intro, conditions: q.conditions, validUntil: q.validUntil, discountPct: q.discountPct,
    lines: lines.map((l) => ({ label: l.label, details: l.details, quantity: l.quantity, unitPrice: l.unitPrice, discountPct: l.discountPct, serviceId: l.serviceId })),
  }), "Quote saved.", (r) => { if (r.ok) setDirty(false); });

  const copy = async (url: string) => { try { await navigator.clipboard.writeText(url); toast("ok", t("Link copied.")); } catch { /* the link stays visible */ } };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-3" data-testid="quote-status">
        <Badge tone={QUOTE_STATUS[q.status]?.tone ?? "muted"}>{QUOTE_STATUS[q.status]?.label ?? q.status}</Badge>
        <span className="text-[14px] text-[var(--muted)]">{t("Total")} <strong className="text-[var(--ink)] tabular-nums" data-testid="quote-total">{money(draft ? live.total : q.total)}</strong></span>
        <a className="btn-link underline underline-offset-4 text-[14px]" href={`/api/admin/quotes/${q.id}/pdf`} target="_blank" rel="noopener" data-testid="pdf-preview">{t("Preview the PDF")}</a>
        <a className="underline underline-offset-4 text-[14px]" href={`/api/admin/quotes/${q.id}/pdf?download`}>{t("Download")}</a>
        {draft && dirty && <span className="text-[13px] text-[var(--warn-text,var(--muted))]">{t("Unsaved changes: the PDF shows the last saved version.")}</span>}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px] items-start">
        <div className="grid gap-6 min-w-0">
          <Card title="Client and quote">
            <fieldset disabled={!draft} className="grid gap-4 sm:grid-cols-2" data-testid="quote-head">
              <Field label="Client name" error={fields.clientName}><Input value={q.clientName} onChange={(e) => set("clientName", e.target.value)} /></Field>
              <Field label="Client email" error={fields.clientEmail}><Input type="email" value={q.clientEmail} onChange={(e) => set("clientEmail", e.target.value)} /></Field>
              <Field label="Company"><Input value={q.clientCompany} onChange={(e) => set("clientCompany", e.target.value)} /></Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Language"><Select value={q.locale} onChange={(e) => set("locale", e.target.value as "en" | "fr")}><option value="fr">Français</option><option value="en">English</option></Select></Field>
                <Field label="Currency" hint={draft ? "Amounts are not converted." : undefined}>
                  <Select value={q.currency} onChange={(e) => set("currency", e.target.value)}>
                    {[...new Set(["EUR", "USD", "MGA", q.currency])].map((c) => <option key={c} value={c}>{c === "MGA" ? "Ariary (Ar)" : c}</option>)}
                  </Select>
                </Field>
              </div>
              <Field label="Quote title" className="sm:col-span-2"><Input value={q.title} onChange={(e) => set("title", e.target.value)} /></Field>
              <Field label="Introduction (optional)" className="sm:col-span-2"><Textarea rows={3} value={q.intro} onChange={(e) => set("intro", e.target.value)} /></Field>
            </fieldset>
          </Card>

          <Card title="Lines">
            <fieldset disabled={!draft} className="grid gap-3" data-testid="quote-lines">
              {fields.lines && <p className="text-[13px] text-[var(--danger-text)]">{t(fields.lines)}</p>}
              {lines.map((l, i) => {
                const unit = live.parsed[i].unit;
                const lt = unit === null ? null : lineTotal({ quantity: l.quantity || 0, unitPrice: unit, discountPct: l.discountPct || 0 });
                return (
                  <div key={l.key} className="rounded-xl border border-[var(--line)] bg-[var(--bg)] p-3 grid gap-3" data-testid="quote-line">
                    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                      <Field label="Description" error={fields[`lines.${i}.label`]}><Input value={l.label} onChange={(e) => setLine(i, { label: e.target.value })} /></Field>
                      {draft && <div className="flex items-end gap-1">
                        <Button variant="ghost" className="!h-10 !px-2" aria-label={t("Move up")} disabled={i === 0} onClick={() => { const n = [...lines]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setLines(n); setDirty(true); }}>▲</Button>
                        <Button variant="ghost" className="!h-10 !px-2" aria-label={t("Move down")} disabled={i === lines.length - 1} onClick={() => { const n = [...lines]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; setLines(n); setDirty(true); }}>▼</Button>
                        <Button variant="ghost" className="!h-10" onClick={() => { setLines(lines.filter((_, j) => j !== i)); setDirty(true); }}>{t("Remove")}</Button>
                      </div>}
                    </div>
                    <Field label="Details (optional)"><Textarea rows={2} value={l.details} onChange={(e) => setLine(i, { details: e.target.value })} /></Field>
                    <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 items-end">
                      <Field label="Quantity" error={fields[`lines.${i}.quantity`]}><Input type="number" min={1} max={9999} value={l.quantity} onChange={(e) => setLine(i, { quantity: Math.max(0, Math.floor(Number(e.target.value))) })} /></Field>
                      <Field label={`${t("Unit price")} (${q.currency === "MGA" ? "Ar" : q.currency})`} error={unit === null ? t("Invalid amount") : undefined}>
                        <Input inputMode="decimal" value={l.unitPrice} data-testid="unit-price" onChange={(e) => setLine(i, { unitPrice: e.target.value })} />
                      </Field>
                      <Field label="Discount %"><Input type="number" min={0} max={100} value={l.discountPct} onChange={(e) => setLine(i, { discountPct: Math.min(100, Math.max(0, Math.floor(Number(e.target.value)))) })} /></Field>
                      <div className="text-right pb-2"><p className="text-[12px] text-[var(--muted)]">{t("Line total")}</p><p className="font-semibold tabular-nums" data-testid="line-total">{lt === null ? "—" : money(lt)}</p></div>
                    </div>
                  </div>
                );
              })}
              {draft && <div><Button variant="ghost" data-testid="add-line" onClick={() => { setLines([...lines, { label: "", details: "", quantity: 1, unitPrice: "", discountPct: 0, serviceId: null, key: k++ }]); setDirty(true); }}>{t("Add a line")}</Button></div>}
            </fieldset>
          </Card>

          <Card title="Validity and terms">
            <fieldset disabled={!draft} className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Valid until" error={fields.validUntil}><Input type="date" value={q.validUntil} onChange={(e) => set("validUntil", e.target.value)} /></Field>
                <Field label="Overall discount %"><Input type="number" min={0} max={100} value={q.discountPct} data-testid="global-discount" onChange={(e) => set("discountPct", Math.min(100, Math.max(0, Math.floor(Number(e.target.value)))))} /></Field>
              </div>
              <Field label="Terms" hint="Printed at the bottom of the quote."><Textarea rows={4} value={q.conditions} onChange={(e) => set("conditions", e.target.value)} /></Field>
            </fieldset>
          </Card>
        </div>

        <div className="grid gap-6 xl:sticky xl:top-6">
          <Card title="Totals">
            <dl className="grid gap-2 text-[14px]" data-testid="totals">
              <div className="flex justify-between"><dt className="text-[var(--muted)]">{t("Subtotal")}</dt><dd className="tabular-nums">{money(draft ? live.subtotal : q.subtotal)}</dd></div>
              {(draft ? live.discount : q.discount) > 0 && <div className="flex justify-between"><dt className="text-[var(--muted)]">{t("Discount")} ({q.discountPct} %)</dt><dd className="tabular-nums">−{money(draft ? live.discount : q.discount)}</dd></div>}
              <div className="flex justify-between text-[17px] font-semibold border-t border-[var(--line)] pt-2"><dt>{t("Total")}</dt><dd className="tabular-nums">{money(draft ? live.total : q.total)}</dd></div>
            </dl>
            <p className="text-[12px] text-[var(--muted)] mt-3">{t("Totals are recalculated by the server when you save.")}</p>
            {draft && <div className="mt-4"><Button disabled={pending} onClick={save} data-testid="save-quote">{pending ? "Saving…" : "Save"}</Button></div>}
          </Card>

          <Card title="Status">
            <div className="grid gap-2" data-testid="quote-actions">
              {draft && <Button variant="ghost" disabled={pending || dirty} onClick={() => run(() => markQuoteSent({ id: q.id }), "Marked as sent.", (r) => { if (r.ok) { setQ({ ...q, status: "sent" }); setLink(r.data as string); } })}>{t("Mark as sent (no email)")}</Button>}
              {!draft && <Button variant="ghost" disabled={pending} onClick={() => run(() => getQuoteLink({ id: q.id }), "", (r) => { if (r.ok) { setLink(r.data as string); copy(r.data as string); } })}>{t("Copy the client link")}</Button>}
              {q.status === "sent" && <>
                <Button variant="ghost" disabled={pending} onClick={() => run(() => setQuoteDecision({ id: q.id, status: "accepted" }), "Quote accepted.", (r) => r.ok && setQ({ ...q, status: "accepted" }))}>{t("Client accepted")}</Button>
                <Button variant="ghost" disabled={pending} onClick={() => run(() => setQuoteDecision({ id: q.id, status: "refused" }), "Quote refused.", (r) => r.ok && setQ({ ...q, status: "refused" }))}>{t("Client refused")}</Button>
              </>}
              {!draft && <Button variant="ghost" disabled={pending} onClick={async () => {
                if (await confirm("Put this quote back to draft? The link already sent will stop working.", "Back to draft")) run(() => reopenQuote({ id: q.id }), "Back to draft.", (r) => { if (r.ok) { setQ({ ...q, status: "draft" }); setLink(null); } });
              }}>{t("Back to draft")}</Button>}
              {q.status !== "accepted" && <Button variant="danger" disabled={pending} onClick={async () => {
                if (await confirm(t("Delete quote {n}?", { n: q.number }))) run(() => deleteQuote({ id: q.id }), "Deleted.", (r) => { if (r.ok) router.push("/admin/quotes"); });
              }}>{t("Delete")}</Button>}
              {link && <div className="grid gap-1 mt-2" data-testid="client-link"><p className="text-[12px] text-[var(--muted)]">{t("Private link for the client:")}</p><Input readOnly value={link} onFocus={(e) => e.currentTarget.select()} /></div>}
            </div>
          </Card>
        </div>
      </div>

      {(q.status === "draft" || q.status === "sent") && (
        <Card title={q.status === "sent" ? "Send again by email" : "Send by email"}>
          <div className="grid gap-4" data-testid="quote-send">
            {mail.templates.length > 1 && (
              <Field label="Template">
                <Select value={tplId ?? ""} onChange={(e) => { const id = Number(e.target.value); const x = mail.templates.find((y) => y.id === id); setTplId(id); if (x) { setSubject(lang === "fr" ? x.subjectFr : x.subjectEn); setBody(lang === "fr" ? x.bodyFr : x.bodyEn); } }}>
                  {mail.templates.map((x) => <option key={x.id} value={x.id}>{t(x.name)}</option>)}
                </Select>
              </Field>
            )}
            <EmailEditor key={`${tplId}-${lang}`} bookingVars={false} reviewVars={false} subscriptionVars={false} lang={lang} vars={{ ...mail.vars, name: q.clientName }} previewNote="as the client will receive it" subject={subject} body={body} onSubject={setSubject} onBody={setBody} />
            <div className="flex flex-wrap items-center gap-3">
              <Button data-testid="send-quote" disabled={pending || dirty || !mail.configured || !q.clientEmail || !subject.trim() || !body.trim()} onClick={async () => {
                if (!(await confirm(t("Send quote {n} to {email}?", { n: q.number, email: q.clientEmail }), "Send"))) return;
                run(() => sendQuote({ id: q.id, templateId: tplId, subject, body }), "Quote sent.", (r) => { if (r.ok) setQ({ ...q, status: "sent" }); });
              }}>{pending ? t("Sending…") : q.clientEmail ? t("Send to {email}", { email: q.clientEmail }) : t("Add the client's email first.")}</Button>
              {dirty && <span className="text-[13px] text-[var(--muted)]">{t("Save the quote before sending it.")}</span>}
              {!mail.configured && <span className="text-[13px] text-[var(--muted)]">{t("Sending is not configured (RESEND_API_KEY). Use “Mark as sent” and share the link yourself.")}</span>}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
