import { z } from "zod";
import { db, schema as s } from "@/db";
import { alertOwner, deliverableOf, latestVersion } from "@/lib/review";
import { clientWrite, done, fail } from "@/lib/review-api";
import { refreshAdmin } from "@/lib/revalidate";

export const dynamic = "force-dynamic";

const schema = z.object({
  deliverableId: z.number().int().positive(),
  name: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(2000),
  x: z.number().min(0).max(1).nullable().optional(),
  y: z.number().min(0).max(1).nullable().optional(),
});

/** A client comment on the latest version of a deliverable (optionally pinned on the image). */
export async function POST(req: Request, ctx: RouteContext<"/api/review/[token]/comment">) {
  const { token } = await ctx.params;
  return clientWrite(req, token, async (p) => {
    const v = schema.safeParse(await req.json().catch(() => null));
    if (!v.success) return fail("invalid");
    const d = await deliverableOf(p.id, v.data.deliverableId);
    const ver = d ? await latestVersion(d.id) : null;
    if (!d || !ver) return fail("not_found", 404);
    const pin = ver.kind === "image" && v.data.x != null && v.data.y != null;
    const [c] = await db().insert(s.clientComments).values({
      projectId: p.id, deliverableId: d.id, versionId: ver.id, author: "client", authorName: v.data.name, body: v.data.body,
      x: pin ? v.data.x! : null, y: pin ? v.data.y! : null,
    }).returning();
    await alertOwner(p, "comment", { deliverable: d.title, name: v.data.name, text: v.data.body });
    refreshAdmin();
    return done({ comment: { ...c, createdAt: c.createdAt.toISOString(), resolvedAt: null } });
  });
}
