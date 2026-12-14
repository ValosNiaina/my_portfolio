"use client";
import { useState } from "react";
import { sendReply } from "@/lib/admin/email-actions";
import type { Vars } from "@/lib/email-templates-core";
import { EmailEditor } from "@/components/admin/EmailEditor";
import { Button, Field, Select, useAction, useConfirm, useT } from "@/components/admin/ui";

type Tpl = { id: number; name: string; subjectEn: string; subjectFr: string; bodyEn: string; bodyFr: string };

/** Reply to a request: pick a template, adjust it, check the preview, then send. Nothing leaves before you confirm. */
export function ReplyComposer({ orderId, to, clientLang, templates, vars, configured }: {
  orderId: number; to: string; clientLang: "en" | "fr"; templates: Tpl[]; vars: { en: Vars; fr: Vars }; configured: boolean;
}) {
  const [tplId, setTplId] = useState<number | null>(null);
  const [lang, setLang] = useState<"en" | "fr">(clientLang);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const { run, pending, fields } = useAction();
  const confirm = useConfirm();
  const t = useT();
  const load = (id: number | null, l: "en" | "fr") => {
    const x = templates.find((y) => y.id === id);
    setSubject(x ? (l === "fr" ? x.subjectFr : x.subjectEn) : "");
    setBody(x ? (l === "fr" ? x.bodyFr : x.bodyEn) : "");
  };
  const tpl = templates.find((y) => y.id === tplId);
  const missing = tpl && !(lang === "fr" ? tpl.subjectFr && tpl.bodyFr : tpl.subjectEn && tpl.bodyEn);
  return (
    <div className="grid gap-5" id="reply" data-testid="reply-composer">
      <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
        <Field label="Template">
          <Select value={tplId ?? ""} data-testid="reply-template" onChange={(e) => { const id = e.target.value ? Number(e.target.value) : null; setTplId(id); load(id, lang); }}>
            <option value="">{t("Blank email")}</option>
            {templates.filter((x) => !/\{(quote_|lien_devis|numéro_devis|total_devis|appointment|rendez_vous|meeting_info|infos_appel|manage_link|lien_rendez_vous)/.test(x.bodyEn + x.bodyFr)).map((x) => <option key={x.id} value={x.id}>{t(x.name)}</option>)}
          </Select>
        </Field>
        <Field label="Language" hint={t("The client wrote in {lang}.", { lang: clientLang.toUpperCase() })}>
          <Select value={lang} data-testid="reply-lang" onChange={(e) => { const l = e.target.value as "en" | "fr"; setLang(l); if (tplId) load(tplId, l); }}>
            <option value="fr">Français</option><option value="en">English</option>
          </Select>
        </Field>
      </div>
      {missing && <p className="text-[13px] text-[var(--danger-text)]">{t("This template has no text in this language yet.")}</p>}
      <EmailEditor key={`${tplId}-${lang}`} quoteVars={false} bookingVars={false} reviewVars={false} subscriptionVars={false} lang={lang} vars={vars[lang]} previewNote="as the client will receive it"
        subject={subject} body={body} onSubject={setSubject} onBody={setBody} errors={{ subject: fields.subject, body: fields.body }} />
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={pending || !configured || !subject.trim() || !body.trim()} data-testid="reply-send" onClick={async () => {
          if (!(await confirm(t("Send this email to {email}?", { email: to }), "Send"))) return;
          run(() => sendReply({ orderId, templateId: tplId, locale: lang, subject, body }), "Email sent.", (r) => { if (r.ok) { setTplId(null); setSubject(""); setBody(""); } });
        }}>{pending ? t("Sending…") : t("Send to {email}", { email: to })}</Button>
        {!configured && <span className="text-[13px] text-[var(--muted)]">{t("Sending is not configured (RESEND_API_KEY). You can still prepare the email.")}</span>}
      </div>
    </div>
  );
}
