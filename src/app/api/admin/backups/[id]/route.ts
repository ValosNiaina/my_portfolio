import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getAdmin } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Private: download one backup as a .json.gz file. */
export async function GET(_req: Request, ctx: RouteContext<"/api/admin/backups/[id]">) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return NextResponse.json({ error: "not found" }, { status: 404 });
  const [b] = await db().select().from(s.backups).where(and(eq(s.backups.id, id), eq(s.backups.status, "ok")));
  if (!b?.data) return NextResponse.json({ error: "not found" }, { status: 404 });
  await logActivity({ actor: admin.email, module: "backups", action: "download", entityId: id, target: b.createdAt.toISOString().slice(0, 16).replace("T", " ") });
  const name = `portfolio-backup-${b.createdAt.toISOString().slice(0, 16).replace(/[T:]/g, "-")}.json.gz`;
  return new NextResponse(new Uint8Array(b.data), {
    headers: {
      "Content-Type": "application/gzip",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
