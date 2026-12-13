import { asc, desc } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { mailConfigured, ownerEmail } from "@/lib/mail";
import { exampleVars } from "@/lib/email-templates";
import { PageHead } from "@/components/admin/ui";
import { TemplatesManager } from "./TemplatesManager";
import { EmailLogTable } from "./EmailLogTable";

export default async function EmailTemplatesPage() {
  await requireAdminPage();
  const [rows, site, profile, exEn, exFr, log] = await Promise.all([
    db().select().from(s.emailTemplates).orderBy(asc(s.emailTemplates.sort), asc(s.emailTemplates.id)),
    getSetting("site"), getSetting("profile"), exampleVars("en"), exampleVars("fr"),
    db().select().from(s.emailLog).orderBy(desc(s.emailLog.createdAt)).limit(30),
  ]);
  return (
    <>
      <PageHead title="Email templates" sub="Reusable emails in French and English. Use them to reply to a request from its page: you always review the email before it is sent." />
      <TemplatesManager
        items={rows.map((r) => ({ id: r.id, key: r.key, name: r.name, subjectEn: r.subjectEn, subjectFr: r.subjectFr, bodyEn: r.bodyEn, bodyFr: r.bodyFr, active: r.active }))}
        examples={{ en: exEn, fr: exFr }}
        status={{ configured: mailConfigured(), customSender: Boolean(process.env.MAIL_FROM), autoConfirm: process.env.MAIL_CONFIRM_CLIENT === "1", testTo: ownerEmail(site, profile) }}
      />
      <EmailLogTable rows={log.map((l) => ({ id: l.id, at: l.createdAt.toISOString(), to: l.toEmail, subject: l.subject, template: l.templateName, kind: l.kind, status: l.status, error: l.error, orderId: l.orderId }))} />
    </>
  );
}
