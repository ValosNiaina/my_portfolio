import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { linkState, overallStatus, projectData } from "@/lib/review";
import { ProjectDetail, type DetailView } from "./ProjectDetail";

export const dynamic = "force-dynamic";

const iso = (d: Date | null) => d?.toISOString() ?? null;

export default async function ClientProjectPage({ params }: PageProps<"/admin/client-projects/[id]">) {
  await requireAdminPage();
  const id = Number((await params).id);
  const [p] = Number.isInteger(id) ? await db().select().from(s.clientProjects).where(eq(s.clientProjects.id, id)) : [];
  if (!p) notFound();
  if (p.unseen) await db().update(s.clientProjects).set({ unseen: 0 }).where(eq(s.clientProjects.id, id)); // seen now
  const data = await projectData(id);
  const [order] = p.orderId ? await db().select({ id: s.orders.id, ref: s.orders.ref }).from(s.orders).where(eq(s.orders.id, p.orderId)) : [];
  const [quote] = p.quoteId ? await db().select({ id: s.quotes.id, number: s.quotes.number }).from(s.quotes).where(eq(s.quotes.id, p.quoteId)) : [];
  const view: DetailView = {
    project: {
      id: p.id, title: p.title, clientName: p.clientName, clientEmail: p.clientEmail, lang: p.lang === "fr" ? "fr" : "en", intro: p.intro, status: p.status,
      orderId: p.orderId, quoteId: p.quoteId, hasLink: !!p.tokenHash, linkExpired: linkState(p) === "expired", linkExpiresAt: iso(p.tokenExpiresAt), linkCreatedAt: iso(p.linkCreatedAt), lastOpenedAt: iso(p.lastOpenedAt),
      overall: overallStatus(p, data.deliverables),
    },
    order: order ?? null, quote: quote ?? null,
    deliverables: data.deliverables.map((d) => ({
      id: d.id, title: d.title, description: d.description, status: d.status,
      versions: d.versions.map((v) => ({ id: v.id, number: v.number, url: v.fileUrl, kind: v.kind, mime: v.mime, bytes: v.bytes, width: v.width, height: v.height, name: v.name, note: v.note, createdAt: v.createdAt.toISOString() })),
      comments: d.comments.map((c) => ({ id: c.id, versionId: c.versionId, author: c.author, authorName: c.authorName, body: c.body, x: c.x, y: c.y, resolvedAt: iso(c.resolvedAt), createdAt: c.createdAt.toISOString() })),
    })),
    approvals: data.approvals.map((a) => ({ id: a.id, deliverableId: a.deliverableId, versionNumber: a.versionNumber, decision: a.decision, name: a.name, note: a.note, createdAt: a.createdAt.toISOString() })),
  };
  return <ProjectDetail v={view} />;
}
