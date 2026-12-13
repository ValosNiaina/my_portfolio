import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getAdmin } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { buildQuotePdf, quoteFileName, quoteLines } from "@/lib/quotes";

export const dynamic = "force-dynamic";

/** Private preview / download of a quote PDF (any status), for the signed-in owner only. */
export async function GET(req: Request, ctx: RouteContext<"/api/admin/quotes/[id]/pdf">) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = Number((await ctx.params).id);
  const [q] = Number.isInteger(id) ? await db().select().from(s.quotes).where(eq(s.quotes.id, id)) : [];
  if (!q) return NextResponse.json({ error: "not found" }, { status: 404 });
  const [lines, profile, settings] = await Promise.all([quoteLines(q.id), getSetting("profile"), getSetting("quotes")]);
  const bytes = await buildQuotePdf(q, lines, profile, settings);
  const download = new URL(req.url).searchParams.has("download");
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${quoteFileName(q)}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
