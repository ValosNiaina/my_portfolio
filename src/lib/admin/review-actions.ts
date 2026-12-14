"use server";
import { and, desc, eq, max } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { deleteImage, publicUrl, statStored } from "@/lib/storage";
import { getSetting } from "@/lib/data";
import { CLIENT_KEY_RE, LINK_DAYS, hashToken, newToken, reviewLink } from "@/lib/review";
import { HOURLY_LIMIT, pickLang, sendLogged, sentLastHour, varsForOrder } from "@/lib/email-templates";
import { renderTemplate } from "@/lib/email-templates-core";
import { refreshAdmin } from "@/lib/revalidate";
import { auditNote, changesBetween } from "@/lib/audit";
import { adminAction, userError } from "./action";

const M = "client_projects";

const details = z.object({
  title: z.string().trim().min(1, "Required").max(160),
  clientName: z.string().trim().max(120),
  clientEmail: z.union([z.literal(""), z.string().trim().email("Invalid email").max(200)]),
  lang: z.enum(["en", "fr"]),
  intro: z.string().trim().max(2000),
  orderId: z.number().int().positive().nullable(),
  quoteId: z.number().int().positive().nullable(),
});

async function project(id: number) {
  const [p] = await db().select().from(s.clientProjects).where(eq(s.clientProjects.id, id));
  if (!p) throw userError("This client project no longer exists.");
  return p;
}
async function deliverable(id: number) {
  const [d] = await db().select().from(s.deliverables).where(eq(s.deliverables.id, id));
  if (!d) throw userError("This deliverable no longer exists.");
  return d;
}
const touch = (id: number) => db().update(s.clientProjects).set({ updatedAt: new Date() }).where(eq(s.clientProjects.id, id));

async function checkLinks(v: { orderId: number | null; quoteId: number | null }) {
  if (v.orderId && !(await db().select({ id: s.orders.id }).from(s.orders).where(eq(s.orders.id, v.orderId))).length) throw userError("That request no longer exists.");
  if (v.quoteId && !(await db().select({ id: s.quotes.id }).from(s.quotes).where(eq(s.quotes.id, v.quoteId))).length) throw userError("That quote no longer exists.");
}

export const createClientProject = adminAction(details, async (v) => {
  await checkLinks(v);
  const [p] = await db().insert(s.clientProjects).values(v).returning({ id: s.clientProjects.id });
  auditNote({ entityId: p.id, target: v.title });
  refreshAdmin();
  return p.id;
}, { module: M, action: "create" });

export const updateClientProject = adminAction(details.extend({ id: z.number().int() }), async ({ id, ...v }) => {
  const old = await project(id);
  await checkLinks(v);
  await db().update(s.clientProjects).set({ ...v, updatedAt: new Date() }).where(eq(s.clientProjects.id, id));
  auditNote({ entityId: id, target: v.title, changes: changesBetween(old, v, ["title", "clientName", "clientEmail", "lang", "intro", "orderId", "quoteId"]) });
  refreshAdmin();
}, { module: M, action: "update" });

/** Closed = the client still sees everything, read-only. */
export const setClientProjectStatus = adminAction(z.object({ id: z.number().int(), status: z.enum(["active", "closed"]) }), async ({ id, status }) => {
  const old = await project(id);
  await db().update(s.clientProjects).set({ status, updatedAt: new Date() }).where(eq(s.clientProjects.id, id));
  auditNote({ entityId: id, target: old.title, changes: [{ field: "status", from: old.status, to: status }] });
  refreshAdmin();
}, { module: M, action: "status" });

export const deleteClientProject = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const p = await project(id);
  const files = await db().select({ key: s.deliverableVersions.fileKey }).from(s.deliverableVersions)
    .innerJoin(s.deliverables, eq(s.deliverables.id, s.deliverableVersions.deliverableId)).where(eq(s.deliverables.projectId, id));
  await db().delete(s.clientProjects).where(eq(s.clientProjects.id, id));
  for (const f of files) await deleteImage(f.key);
  auditNote({ entityId: id, target: p.title });
  refreshAdmin();
}, { module: M, action: "delete" });

/* ── Private link ── */

/**
 * New private link (the previous one stops working). The token is returned
 * once, to be copied or emailed now: only its hash is kept.
 */
export const createReviewLink = adminAction(z.object({ id: z.number().int(), days: z.number().int().refine((d) => (LINK_DAYS as readonly number[]).includes(d)) }), async ({ id, days }) => {
  const p = await project(id);
  const { token, hash } = newToken();
  const expires = new Date(Date.now() + days * 86_400_000);
  await db().update(s.clientProjects).set({ tokenHash: hash, tokenExpiresAt: expires, linkCreatedAt: new Date(), updatedAt: new Date() }).where(eq(s.clientProjects.id, id));
  auditNote({ entityId: id, target: p.title, changes: [{ field: "expires", from: p.tokenExpiresAt?.toISOString() ?? null, to: expires.toISOString() }] });
  refreshAdmin();
  return { token, link: await reviewLink(token), expiresAt: expires.toISOString() };
}, { module: M, action: "link_create" });

export const disableReviewLink = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const p = await project(id);
  await db().update(s.clientProjects).set({ tokenHash: null, tokenExpiresAt: null, updatedAt: new Date() }).where(eq(s.clientProjects.id, id));
  auditNote({ entityId: id, target: p.title });
  refreshAdmin();
}, { module: M, action: "link_disable" });

/** Email the link just created (the token must be the project's current one). */
export const emailReviewLink = adminAction(z.object({ id: z.number().int(), token: z.string().max(100) }), async ({ id, token }) => {
  const p = await project(id);
  if (!p.clientEmail) throw userError("Add the client's email first.");
  if (!p.tokenHash || p.tokenHash !== hashToken(token)) throw userError("This link is no longer the current one. Create a new link.");
  if ((await sentLastHour()) >= HOURLY_LIMIT) throw userError("Sending limit reached (30 emails per hour). Try again later.");
  const [t] = await db().select().from(s.emailTemplates).where(and(eq(s.emailTemplates.key, "review_link"), eq(s.emailTemplates.active, true)));
  if (!t) throw userError("The “Review link” email template is switched off (Email templates).");
  const lang = pickLang(t, p.lang);
  if (!lang.subject || !lang.body) throw userError("The “Review link” email template is empty (Email templates).");
  const base = await varsForOrder({ name: p.clientName, ref: "", items: [], categoryTitle: "", createdAt: p.createdAt }, lang.locale);
  const vars = { ...base, project_title: p.title, review_link: await reviewLink(token) };
  const r = await sendLogged({ to: p.clientEmail, subject: renderTemplate(lang.subject, vars), body: renderTemplate(lang.body, vars), locale: lang.locale, kind: "review", orderId: p.orderId, templateId: t.id, templateName: t.name });
  if (r.status !== "sent") throw userError("The email could not be sent. Check the email settings (Resend), or copy the link instead.");
  auditNote({ entityId: id, target: p.title });
  refreshAdmin();
}, { module: M, action: "link_email" });

/* ── Deliverables & versions ── */

export const addDeliverable = adminAction(z.object({ projectId: z.number().int(), title: z.string().trim().min(1, "Required").max(160), description: z.string().trim().max(2000) }), async ({ projectId, title, description }) => {
  const p = await project(projectId);
  const [m] = await db().select({ n: max(s.deliverables.sort) }).from(s.deliverables).where(eq(s.deliverables.projectId, projectId));
  const [d] = await db().insert(s.deliverables).values({ projectId, title, description, sort: (m?.n ?? -1) + 1 }).returning({ id: s.deliverables.id });
  await touch(projectId);
  auditNote({ entityId: d.id, target: `${p.title} › ${title}` });
  refreshAdmin();
  return d.id;
}, { module: M, action: "deliverable_add" });

export const updateDeliverable = adminAction(z.object({ id: z.number().int(), title: z.string().trim().min(1, "Required").max(160), description: z.string().trim().max(2000) }), async ({ id, ...v }) => {
  const d = await deliverable(id);
  await db().update(s.deliverables).set(v).where(eq(s.deliverables.id, id));
  await touch(d.projectId);
  auditNote({ entityId: id, target: v.title, changes: changesBetween(d, v, ["title", "description"]) });
  refreshAdmin();
}, { module: M, action: "deliverable_edit" });

export const deleteDeliverable = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const d = await deliverable(id);
  const files = await db().select({ key: s.deliverableVersions.fileKey }).from(s.deliverableVersions).where(eq(s.deliverableVersions.deliverableId, id));
  await db().delete(s.deliverables).where(eq(s.deliverables.id, id));
  for (const f of files) await deleteImage(f.key);
  await touch(d.projectId);
  auditNote({ entityId: id, target: d.title });
  refreshAdmin();
}, { module: M, action: "deliverable_delete" });

const KIND: Record<string, { kind: string; mime: string }> = {
  webp: { kind: "image", mime: "image/webp" }, svg: { kind: "image", mime: "image/svg+xml" },
  pdf: { kind: "pdf", mime: "application/pdf" }, mp4: { kind: "video", mime: "video/mp4" }, webm: { kind: "video", mime: "video/webm" },
};

/** A new version, from a file just uploaded to the private "client" folder. The client is asked to review it again. */
export const addVersion = adminAction(z.object({
  deliverableId: z.number().int(), key: z.string().max(200), name: z.string().max(200),
  width: z.number().int().min(0).max(100000).nullable(), height: z.number().int().min(0).max(100000).nullable(), note: z.string().trim().max(2000),
}), async ({ deliverableId, key, name, width, height, note }) => {
  const d = await deliverable(deliverableId);
  if (!CLIENT_KEY_RE.test(key)) throw userError("Upload the file again.");
  const bytes = await statStored(key);
  if (bytes == null) throw userError("Upload the file again.");
  const used = await db().select({ id: s.deliverableVersions.id }).from(s.deliverableVersions).where(eq(s.deliverableVersions.fileKey, key));
  if (used.length) throw userError("This file is already a version.");
  const k = KIND[key.split(".").pop()!];
  const [m] = await db().select({ n: max(s.deliverableVersions.number) }).from(s.deliverableVersions).where(eq(s.deliverableVersions.deliverableId, deliverableId));
  const number = (m?.n ?? 0) + 1;
  await db().transaction(async (tx) => {
    await tx.insert(s.deliverableVersions).values({ deliverableId, number, fileKey: key, fileUrl: publicUrl(key), kind: k.kind, mime: k.mime, bytes, width: k.kind === "image" ? width : null, height: k.kind === "image" ? height : null, name: name.slice(0, 200), note });
    await tx.update(s.deliverables).set({ status: "in_review" }).where(eq(s.deliverables.id, deliverableId));
  });
  await touch(d.projectId);
  auditNote({ entityId: deliverableId, target: `${d.title} · v${number}` });
  refreshAdmin();
  return number;
}, { module: M, action: "version_upload" });

/** Only the latest version, and only if the client has not decided on it yet. */
export const deleteVersion = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const [v] = await db().select().from(s.deliverableVersions).where(eq(s.deliverableVersions.id, id));
  if (!v) throw userError("This version no longer exists.");
  const d = await deliverable(v.deliverableId);
  const [latest] = await db().select().from(s.deliverableVersions).where(eq(s.deliverableVersions.deliverableId, d.id)).orderBy(desc(s.deliverableVersions.number)).limit(1);
  if (latest?.id !== v.id) throw userError("Only the latest version can be deleted.");
  if ((await db().select({ id: s.approvals.id }).from(s.approvals).where(eq(s.approvals.versionId, id))).length) throw userError("The client already approved or commented on this version: it is kept as a record.");
  if ((await db().select({ id: s.clientComments.id }).from(s.clientComments).where(and(eq(s.clientComments.versionId, id), eq(s.clientComments.author, "client")))).length) throw userError("The client already approved or commented on this version: it is kept as a record.");
  await db().delete(s.deliverableVersions).where(eq(s.deliverableVersions.id, id));
  const [prev] = await db().select().from(s.deliverableVersions).where(eq(s.deliverableVersions.deliverableId, d.id)).orderBy(desc(s.deliverableVersions.number)).limit(1);
  // back to the state of the previous version (its last decision), or "waiting" if none is left
  let status = "waiting";
  if (prev) {
    const [a] = await db().select().from(s.approvals).where(eq(s.approvals.versionId, prev.id)).orderBy(desc(s.approvals.id)).limit(1);
    status = a?.decision ?? "in_review";
  }
  await db().update(s.deliverables).set({ status }).where(eq(s.deliverables.id, d.id));
  await deleteImage(v.fileKey);
  await touch(d.projectId);
  auditNote({ entityId: d.id, target: `${d.title} · v${v.number}` });
  refreshAdmin();
}, { module: M, action: "version_delete" });

/* ── Comments ── */

export const replyComment = adminAction(z.object({ deliverableId: z.number().int(), body: z.string().trim().min(1, "Required").max(2000) }), async ({ deliverableId, body }) => {
  const d = await deliverable(deliverableId);
  const [v] = await db().select().from(s.deliverableVersions).where(eq(s.deliverableVersions.deliverableId, d.id)).orderBy(desc(s.deliverableVersions.number)).limit(1);
  const profile = await getSetting("profile");
  await db().insert(s.clientComments).values({ projectId: d.projectId, deliverableId: d.id, versionId: v?.id ?? null, author: "owner", authorName: profile.artistName, body });
  await touch(d.projectId);
  auditNote({ entityId: d.id, target: d.title });
  refreshAdmin();
}, { module: M, action: "comment_reply" });

export const resolveComment = adminAction(z.object({ id: z.number().int(), resolved: z.boolean() }), async ({ id, resolved }) => {
  const [c] = await db().select().from(s.clientComments).where(eq(s.clientComments.id, id));
  if (!c) throw userError("This comment no longer exists.");
  await db().update(s.clientComments).set({ resolvedAt: resolved ? new Date() : null }).where(eq(s.clientComments.id, id));
  auditNote({ entityId: id, target: c.body.slice(0, 60), changes: [{ field: "resolved", from: !!c.resolvedAt, to: resolved }] });
  refreshAdmin();
}, { module: M, action: "comment_resolve" });

/** Options for linking a project to a request or a quote. */
export const linkOptions = adminAction(z.object({}), async () => {
  const [orders, quotes] = await Promise.all([
    db().select({ id: s.orders.id, ref: s.orders.ref, name: s.orders.name }).from(s.orders).orderBy(desc(s.orders.createdAt)).limit(100),
    db().select({ id: s.quotes.id, number: s.quotes.number, client: s.quotes.clientName, title: s.quotes.title }).from(s.quotes).orderBy(desc(s.quotes.createdAt)).limit(100),
  ]);
  return { orders, quotes };
});

