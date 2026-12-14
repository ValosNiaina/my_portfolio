import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { alertOwner, deliverableOf, latestVersion } from "@/lib/review";
import { clientWrite, done, fail } from "@/lib/review-api";
import { refreshAdmin } from "@/lib/revalidate";

export const dynamic = "force-dynamic";

const schema = z.object({
  deliverableId: z.number().int().positive(),
  versionId: z.number().int().positive(),
  decision: z.enum(["approved", "changes_requested"]),
  name: z.string().trim().min(2).max(80),
  note: z.string().trim().max(2000).default(""),
  confirm: z.literal(true),
});

/**
 * "Approve" or "Request changes" on the latest version. Recorded with the
 * name typed by the client, the date and the version number; never edited.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/review/[token]/decision">) {
  const { token } = await ctx.params;
  return clientWrite(req, token, async (p) => {
    const v = schema.safeParse(await req.json().catch(() => null));
    if (!v.success) return fail("invalid");
    if (v.data.decision === "changes_requested" && v.data.note.length < 3) return fail("note_required");
    const d = await deliverableOf(p.id, v.data.deliverableId);
    const ver = d ? await latestVersion(d.id) : null;
    if (!d || !ver) return fail("not_found", 404);
    if (ver.id !== v.data.versionId) return fail("outdated", 409); // a newer version was uploaded meanwhile
    if (d.status === "approved") return fail("already_approved", 409);
    const result = await db().transaction(async (tx) => {
      const [a] = await tx.insert(s.approvals).values({
        projectId: p.id, deliverableId: d.id, versionId: ver.id, versionNumber: ver.number,
        decision: v.data.decision, name: v.data.name, note: v.data.note,
      }).returning();
      await tx.update(s.deliverables).set({ status: v.data.decision }).where(eq(s.deliverables.id, d.id));
      if (v.data.decision === "changes_requested")
        await tx.insert(s.clientComments).values({ projectId: p.id, deliverableId: d.id, versionId: ver.id, author: "client", authorName: v.data.name, body: v.data.note });
      return a;
    });
    await alertOwner(p, v.data.decision === "approved" ? "approved" : "changes", { deliverable: d.title, name: v.data.name, text: v.data.note, version: ver.number });
    refreshAdmin();
    return done({ approval: { ...result, createdAt: result.createdAt.toISOString() } });
  });
}
