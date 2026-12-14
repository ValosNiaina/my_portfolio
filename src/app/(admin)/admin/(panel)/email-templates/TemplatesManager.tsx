"use client";
import { useState } from "react";
import { deleteTemplate, saveTemplate, sendTestEmail } from "@/lib/admin/email-actions";
import type { Vars } from "@/lib/email-templates-core";
import { EmailEditor } from "@/components/admin/EmailEditor";
import { Badge, Button, Card, Empty, Field, Input, Toggle, useAction, useConfirm, useT } from "@/components/admin/ui";

type Tpl = { id: number | null; key: string | null; name: string; subjectEn: string; subjectFr: string; bodyEn: string; bodyFr: string; active: boolean };
const blank: Tpl = { id: null, key: null, name: "", subjectEn: "", subjectFr: "", bodyEn: "", bodyFr: "", active: true };
const langs = (x: Tpl) => [x.subjectFr && x.bodyFr && "FR", x.subjectEn && x.bodyEn && "EN"].filter(Boolean).join(" · ");

const KEY_HINT: Record<string, string> = {
  order_received: "Used automatically after each request (when the confirmation is on).",
  quote_sent: "Suggested when you send a quote by email.",
  booking_received: "Sent automatically when someone books a call (if email is configured).",
  booking_confirmed: "Sent when you confirm a call, with the calendar file.",
  booking_cancelled: "Sent when you cancel a call from the dashboard.",
  review_link: "Sent from a client project when you email the private review link.",
  subscription_received: "Sent automatically when someone asks for a subscription on the site (if email is configured).",
};

export function TemplatesManager({ items, examples, status }: {
  items: (Tpl & { id: number })[]; examples: { en: Vars; fr: Vars };
  status: { configured: boolean; customSender: boolean; autoConfirm: boolean; testTo: string };
}) {
  const [edit, setEdit] = useState<Tpl | null>(null);
  const [lang, setLang] = useState<"fr" | "en">("fr");
  const { run, pending, fields } = useAction();
  const confirm = useConfirm();
  const t = useT();
  const L = lang === "fr" ? "Fr" : "En";

  return (
    <div className="grid gap-6">
      <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4 text-[14px] grid gap-1.5" data-testid="mail-status">
        <p>{status.configured ? <Badge tone="ok">Sending is configured</Badge> : <Badge tone="warn">Sending is not configured</Badge>}{" "}
          <span className="text-[var(--muted)]">{t(status.configured ? "Emails are sent through Resend." : "Add RESEND_API_KEY in Vercel to send emails. You can already write and preview templates.")}</span></p>
        {status.configured && !status.customSender && <p className="text-[var(--muted)]">{t("No sender domain yet (MAIL_FROM): Resend only delivers to your own Resend account address until a domain is verified.")}</p>}
        <p className="text-[var(--muted)]">{t(status.autoConfirm ? "Automatic confirmation to clients: on (template “Request received”)." : "Automatic confirmation to clients: off (set MAIL_CONFIRM_CLIENT=1 once your sender domain is verified).")}</p>
      </div>

      <div className="grid gap-3">
        <div><Button onClick={() => { setEdit({ ...blank }); }} data-testid="tpl-add">New template</Button></div>
        {items.length === 0 ? <Empty text="No templates yet." /> : (
          <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {items.map((x) => (
              <li key={x.id} data-testid="tpl-row" className={`rounded-xl border p-4 grid gap-2 bg-[var(--bg-2)] ${edit?.id === x.id ? "border-[var(--accent)]" : "border-[var(--line)]"}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium mr-auto">{t(x.name)}</p>
                  {x.key && <Badge tone="info">Automatic</Badge>}
                  <Badge tone={x.active ? "ok" : "muted"}>{x.active ? "Active" : "Off"}</Badge>
                </div>
                <p className="text-[13px] text-[var(--muted)] line-clamp-1">{x.subjectFr || x.subjectEn}</p>
                <p className="text-[12px] text-[var(--muted)]">{langs(x)}</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="ghost" className="!h-8" onClick={() => setEdit({ ...x, name: t(x.name) })}>Edit</Button>
                  {!x.key && <Button variant="danger" className="!h-8" disabled={pending} onClick={async () => {
                    if (await confirm(t("Delete the template “{name}”?", { name: t(x.name) }))) { run(() => deleteTemplate({ id: x.id }), "Deleted."); if (edit?.id === x.id) setEdit(null); }
                  }}>Delete</Button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {edit && (
        <Card title={edit.id ? "Edit template" : "New template"} actions={
          <div className="inline-flex rounded-lg border border-[var(--line)] p-0.5 text-[12px]" role="group" aria-label={t("Language")}>
            {(["fr", "en"] as const).map((l) => (
              <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} data-testid={`tpl-lang-${l}`}
                className={`px-2.5 h-7 rounded-md ${lang === l ? "bg-[var(--soft)] text-[var(--soft-ink)] font-medium" : "text-[var(--muted)]"}`}>{l.toUpperCase()}</button>
            ))}
          </div>
        }>
          <div className="grid gap-5" data-testid="tpl-editor">
            <div className="grid gap-4 sm:grid-cols-[1fr_auto] items-end">
              <Field label="Template name" error={fields.name} hint={edit.key ? KEY_HINT[edit.key] : undefined}>
                <Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
              </Field>
              <Toggle checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} label="Active" />
            </div>
            <EmailEditor key={lang} lang={lang} vars={examples[lang]} previewNote="with example values"
              subject={edit[`subject${L}`]} body={edit[`body${L}`]}
              onSubject={(v) => setEdit({ ...edit, [`subject${L}`]: v })} onBody={(v) => setEdit({ ...edit, [`body${L}`]: v })}
              errors={{ subject: fields[`subject${L}`], body: fields[`body${L}`] }} />
            {(fields.subjectEn || fields.bodyEn || fields.subjectFr || fields.bodyFr) && (
              <p className="text-[13px] text-[var(--danger-text)]">{t("Check both languages (FR and EN tabs).")}</p>
            )}
            <p className="text-[12px] text-[var(--muted)]">{t("A language left empty is not used: clients get the other language.")}</p>
            <div className="flex flex-wrap gap-2">
              <Button disabled={pending} onClick={() => run(() => saveTemplate({ id: edit.id, name: edit.name, subjectEn: edit.subjectEn, subjectFr: edit.subjectFr, bodyEn: edit.bodyEn, bodyFr: edit.bodyFr, active: edit.active }), "Template saved.", (r) => r.ok && setEdit((e) => e && { ...e, id: (r.data as number) ?? e.id }))}>
                {pending ? "Saving…" : "Save"}
              </Button>
              <Button variant="ghost" disabled={pending || !status.configured} title={status.configured ? undefined : t("Sending is not configured")}
                onClick={() => run(() => sendTestEmail({ subject: edit[`subject${L}`], body: edit[`body${L}`], locale: lang, name: edit.name }), t("Test email sent to {email}.", { email: status.testTo }))}>
                {t("Send a test to {email}", { email: status.testTo })}
              </Button>
              <Button variant="ghost" onClick={() => setEdit(null)}>Close</Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
