import type { Metadata } from "next";
import { hasDb } from "@/db";
import { getSetting } from "@/lib/data";
import { markOpened, projectByToken, projectData } from "@/lib/review";
import { ReviewClient, type ReviewView } from "./ReviewClient";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getSetting("profile");
  return { title: `Review · ${profile.artistName}` };
}

export default async function ReviewPage({ params }: PageProps<"/review/[token]">) {
  const { token } = await params;
  const profile = await getSetting("profile");
  const r = hasDb() ? await projectByToken(token) : { state: "invalid" as const };
  if (r.state !== "ok") return <ReviewClient token="" artist={profile.artistName} email={profile.email} state={r.state} view={null} />;
  const p = r.project;
  await markOpened(p);
  const data = await projectData(p.id);
  const file = (id: number) => `/api/review/${token}/file/${id}`;
  const view: ReviewView = {
    title: p.title, clientName: p.clientName, intro: p.intro, lang: p.lang === "fr" ? "fr" : "en", closed: p.status === "closed",
    expiresAt: p.tokenExpiresAt!.toISOString(),
    deliverables: data.deliverables.filter((d) => d.versions.length > 0).map((d) => ({
      id: d.id, title: d.title, description: d.description, status: d.status,
      versions: d.versions.map((v) => ({ id: v.id, number: v.number, url: file(v.id), kind: v.kind, name: v.name, note: v.note, width: v.width, height: v.height, createdAt: v.createdAt.toISOString() })),
      comments: d.comments.map((c) => ({ id: c.id, versionId: c.versionId, author: c.author, authorName: c.author === "owner" ? profile.artistName : c.authorName, body: c.body, x: c.x, y: c.y, resolved: !!c.resolvedAt, createdAt: c.createdAt.toISOString() })),
      approvals: data.approvals.filter((a) => a.deliverableId === d.id).map((a) => ({ id: a.id, versionNumber: a.versionNumber, decision: a.decision, name: a.name, createdAt: a.createdAt.toISOString() })),
    })),
  };
  return <ReviewClient token={token} artist={profile.artistName} email={profile.email} state="ok" view={view} />;
}
