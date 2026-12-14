import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getSetting, getSiteData } from "@/lib/data";
import { siteBase } from "@/lib/seo";
import { ownerEmail, sendMail } from "@/lib/mail";
import { notify } from "@/lib/notifications";

export type ClientProject = typeof s.clientProjects.$inferSelect;
export type Deliverable = typeof s.deliverables.$inferSelect;
export type Version = typeof s.deliverableVersions.$inferSelect;
export type Comment = typeof s.clientComments.$inferSelect;
export type Approval = typeof s.approvals.$inferSelect;

export const LINK_DAYS = [7, 30, 60, 90] as const;
export const CLIENT_KEY_RE = /^client\/\d{4}-\d{2}\/[0-9a-f-]{36}\.(webp|svg|pdf|mp4|webm)$/;

/* ── Private link ──────────────────────────────────────── */

/** 256-bit random token; only its SHA-256 is stored. */
export function newToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export async function reviewLink(token: string) {
  return `${await siteBase()}/review/${token}`;
}

/** The project behind a link: "ok", or why it can't be opened. */
export async function projectByToken(token: string): Promise<{ state: "ok"; project: ClientProject } | { state: "invalid" | "expired" }> {
  if (!TOKEN_RE.test(token)) return { state: "invalid" };
  const [p] = await db().select().from(s.clientProjects).where(eq(s.clientProjects.tokenHash, hashToken(token)));
  if (!p) return { state: "invalid" };
  if (!p.tokenExpiresAt || p.tokenExpiresAt.getTime() < Date.now()) return { state: "expired" };
  return { state: "ok", project: p };
}

/* ── Data ──────────────────────────────────────────────── */

export async function projectData(projectId: number) {
  const ds = await db().select().from(s.deliverables).where(eq(s.deliverables.projectId, projectId)).orderBy(asc(s.deliverables.sort), asc(s.deliverables.id));
  const ids = ds.map((d) => d.id);
  const [versions, comments, approvals] = ids.length ? await Promise.all([
    db().select().from(s.deliverableVersions).where(inArray(s.deliverableVersions.deliverableId, ids)).orderBy(asc(s.deliverableVersions.number)),
    db().select().from(s.clientComments).where(eq(s.clientComments.projectId, projectId)).orderBy(asc(s.clientComments.createdAt), asc(s.clientComments.id)),
    db().select().from(s.approvals).where(eq(s.approvals.projectId, projectId)).orderBy(desc(s.approvals.createdAt), desc(s.approvals.id)),
  ]) : [[], [], []];
  return {
    deliverables: ds.map((d) => ({
      ...d,
      versions: versions.filter((v) => v.deliverableId === d.id),
      comments: comments.filter((c) => c.deliverableId === d.id),
    })),
    approvals,
  };
}
export type ProjectData = Awaited<ReturnType<typeof projectData>>;

/** Overall state shown in lists. */
export function overallStatus(p: Pick<ClientProject, "status">, ds: Pick<Deliverable, "status">[]) {
  if (p.status === "closed") return "closed";
  const live = ds.filter((d) => d.status !== "waiting");
  if (!live.length) return "preparing";
  if (live.some((d) => d.status === "changes_requested")) return "changes_requested";
  if (ds.every((d) => d.status === "approved")) return "approved";
  return "in_review";
}

export async function listProjects() {
  const ps = await db().select().from(s.clientProjects).orderBy(desc(s.clientProjects.updatedAt));
  const ds = ps.length ? await db().select({ projectId: s.deliverables.projectId, status: s.deliverables.status }).from(s.deliverables).where(inArray(s.deliverables.projectId, ps.map((p) => p.id))) : [];
  return ps.map((p) => {
    const mine = ds.filter((d) => d.projectId === p.id);
    return { ...p, deliverables: mine.length, approved: mine.filter((d) => d.status === "approved").length, overall: overallStatus(p, mine), link: linkState(p) };
  });
}

/** none | active | expired */
export function linkState(p: Pick<ClientProject, "tokenHash" | "tokenExpiresAt">) {
  if (!p.tokenHash) return "none" as const;
  return !p.tokenExpiresAt || p.tokenExpiresAt.getTime() < Date.now() ? ("expired" as const) : ("active" as const);
}

/** Remember when the client last opened the page (at most one write every 5 minutes). */
export async function markOpened(p: ClientProject) {
  if (p.lastOpenedAt && Date.now() - p.lastOpenedAt.getTime() < 5 * 60_000) return;
  await db().update(s.clientProjects).set({ lastOpenedAt: new Date() }).where(eq(s.clientProjects.id, p.id));
}

export async function unseenTotal() {
  const [r] = await db().select({ n: sql<number>`coalesce(sum(${s.clientProjects.unseen}), 0)::int` }).from(s.clientProjects);
  return Number(r?.n ?? 0);
}

/* ── Owner alerts ──────────────────────────────────────── */

/** Notification + optional email to the owner after a client comment or decision. */
export async function alertOwner(p: ClientProject, kind: "comment" | "approved" | "changes", d: { deliverable: string; name: string; text?: string; version?: number }) {
  await db().update(s.clientProjects).set({ unseen: sql`${s.clientProjects.unseen} + 1`, updatedAt: new Date() }).where(eq(s.clientProjects.id, p.id));
  const type = kind === "comment" ? "client_comment" : kind === "approved" ? "client_approved" : "client_changes";
  await notify({ type, href: `/admin/client-projects/${p.id}`, data: { project: p.title, deliverable: d.deliverable, name: d.name, excerpt: (d.text ?? "").slice(0, 140), version: d.version ?? null } });
  const prefs = await getSetting("notifications");
  if (prefs.email.client === false) return;
  const { site, profile } = await getSiteData();
  const what = kind === "comment" ? "New comment" : kind === "approved" ? `Approved (version ${d.version})` : `Changes requested (version ${d.version})`;
  await sendMail({
    to: ownerEmail(site, profile), replyTo: p.clientEmail || undefined,
    subject: `${what} · ${p.title} · ${d.deliverable}`,
    text: `${d.name} · ${p.title} › ${d.deliverable}\n${what}\n\n${d.text ?? ""}\n\nOpen it in the dashboard: Client projects.`,
  }).catch((e) => console.error("[review] owner email failed", e));
}

/** Latest version of a deliverable. */
export async function latestVersion(deliverableId: number) {
  const [v] = await db().select().from(s.deliverableVersions).where(eq(s.deliverableVersions.deliverableId, deliverableId)).orderBy(desc(s.deliverableVersions.number)).limit(1);
  return v ?? null;
}

/** Deliverable of this project, or null. */
export async function deliverableOf(projectId: number, deliverableId: number) {
  const [d] = await db().select().from(s.deliverables).where(and(eq(s.deliverables.id, deliverableId), eq(s.deliverables.projectId, projectId)));
  return d ?? null;
}
