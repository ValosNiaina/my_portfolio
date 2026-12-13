"use server";
import { eq, max } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { mailConfigured, ownerEmail } from "@/lib/mail";
import { exampleVars, HOURLY_LIMIT, sendLogged, sentLastHour, varsForOrder } from "@/lib/email-templates";
import { renderTemplate } from "@/lib/email-templates-core";
import { refreshAdmin } from "@/lib/revalidate";
import { adminAction, userError } from "./action";
import { auditNote, changesBetween } from "@/lib/audit";

const subject = z.string().trim().max(200, "Keep the subject under 200 characters.");
const body = z.string().trim().max(10000, "This email is too long.");

const template = z.object({
  id: z.number().int().nullable(),
  name: z.string().trim().min(1, "Required.").max(80),
  subjectEn: subject, subjectFr: subject, bodyEn: body, bodyFr: body,
  active: z.boolean(),
}).superRefine((t, ctx) => {
  for (const L of ["En", "Fr"] as const) {
    if (t[`subject${L}`] && !t[`body${L}`]) ctx.addIssue({ code: "custom", path: [`body${L}`], message: "Write the email text." });
    if (!t[`subject${L}`] && t[`body${L}`]) ctx.addIssue({ code: "custom", path: [`subject${L}`], message: "Write the subject." });
  }
  if (!t.subjectEn && !t.subjectFr && !t.bodyEn && !t.bodyFr) ctx.addIssue({ code: "custom", path: ["subjectFr"], message: "Write the email in at least one language." });
});

export const saveTemplate = adminAction(template, async ({ id, ...v }) => {
  const d = db();
  if (id) {
    const [old] = await d.select().from(s.emailTemplates).where(eq(s.emailTemplates.id, id));
    if (!old) throw userError("This template no longer exists.");
    await d.update(s.emailTemplates).set({ ...v, updatedAt: new Date() }).where(eq(s.emailTemplates.id, id));
    auditNote({ target: v.name, changes: changesBetween(old, v, ["name", "subjectEn", "subjectFr", "bodyEn", "bodyFr", "active"]) });
    refreshAdmin();
    return id;
  }
  const [{ m }] = await d.select({ m: max(s.emailTemplates.sort) }).from(s.emailTemplates);
  const [row] = await d.insert(s.emailTemplates).values({ ...v, sort: (m ?? -1) + 1 }).returning({ id: s.emailTemplates.id });
  auditNote({ entityId: row.id, target: v.name });
  refreshAdmin();
  return row.id;
}, { module: "emails", action: (i) => (i.id ? "update" : "create") });

export const deleteTemplate = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const d = db();
  const [t] = await d.select().from(s.emailTemplates).where(eq(s.emailTemplates.id, id));
  if (!t) return;
  if (t.key) throw userError("This template is used by the website automatically. Switch it off instead of deleting it.");
  await d.delete(s.emailTemplates).where(eq(s.emailTemplates.id, id));
  auditNote({ target: t.name });
  refreshAdmin();
}, { module: "emails", action: "delete" });

async function guard() {
  if (!mailConfigured()) throw userError("Email sending is not configured yet (RESEND_API_KEY). Nothing was sent.");
  if ((await sentLastHour()) >= HOURLY_LIMIT) throw userError("Sending limit reached (30 emails per hour). Try again later.");
}

/** Test email: always to your own address, with example values. */
export const sendTestEmail = adminAction(z.object({ subject: subject.min(1, "Write the subject."), body: body.min(1, "Write the email text."), locale: z.enum(["en", "fr"]), name: z.string().max(80) }), async (m) => {
  await guard();
  const [site, profile] = await Promise.all([getSetting("site"), getSetting("profile")]);
  const to = ownerEmail(site, profile);
  const vars = await exampleVars(m.locale);
  const r = await sendLogged({ to, subject: `[Test] ${renderTemplate(m.subject, vars)}`, body: renderTemplate(m.body, vars), locale: m.locale, kind: "test", templateName: m.name });
  if (r.status !== "sent") throw userError(`Resend refused the email: ${r.error ?? "unknown error"}`);
  auditNote({ target: m.name || m.subject, changes: [{ field: "to", from: null, to }] });
  refreshAdmin();
  return to;
}, { module: "emails", action: "send_test" });

/**
 * Reply to a request after review. The recipient is always the email saved
 * with the request (never sent by the browser); variables are filled here.
 */
export const sendReply = adminAction(z.object({
  orderId: z.number().int(), templateId: z.number().int().nullable(), locale: z.enum(["en", "fr"]),
  subject: subject.min(1, "Write the subject."), body: body.min(1, "Write the email text."),
}), async (m) => {
  await guard();
  const d = db();
  const [o] = await d.select().from(s.orders).where(eq(s.orders.id, m.orderId));
  if (!o) throw userError("This request no longer exists.");
  const [t] = m.templateId ? await d.select().from(s.emailTemplates).where(eq(s.emailTemplates.id, m.templateId)) : [];
  const vars = await varsForOrder(o, m.locale);
  const r = await sendLogged({
    to: o.email, subject: renderTemplate(m.subject, vars), body: renderTemplate(m.body, vars), locale: m.locale, kind: "reply",
    orderId: o.id, templateId: t?.id ?? null, templateName: t?.name ?? "",
  });
  if (r.status !== "sent") throw userError(`Resend refused the email: ${r.error ?? "unknown error"}`);
  // a reply moves a new lead to "contacted"
  if (o.leadStatus === "new") await d.update(s.orders).set({ leadStatus: "contacted" }).where(eq(s.orders.id, o.id));
  auditNote({ entityId: o.id, target: `${o.ref} · ${o.name}`, changes: [{ field: "template", from: null, to: t?.name ?? "—" }] });
  refreshAdmin();
}, { module: "emails", action: "send_reply" });
