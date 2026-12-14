import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema as s } from "@/db";
import { projectByToken } from "@/lib/review";
import { readStored } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Small enough to send through the function (Vercel's response limit is 4.5 MB). */
const STREAM_MAX = 4 * 1024 * 1024;

/**
 * A deliverable file, only for a valid link of its own project. Files are
 * stored under random addresses that appear nowhere else; small files are
 * sent from here, larger ones (long PDFs, videos) by a redirect to that address.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/review/[token]/file/[versionId]">) {
  const { token, versionId } = await ctx.params;
  const r = await projectByToken(token);
  const id = Number(versionId);
  if (r.state !== "ok" || !Number.isInteger(id)) return new NextResponse("Not found", { status: 404 });
  const [row] = await db().select({ v: s.deliverableVersions }).from(s.deliverableVersions)
    .innerJoin(s.deliverables, eq(s.deliverables.id, s.deliverableVersions.deliverableId))
    .where(and(eq(s.deliverableVersions.id, id), eq(s.deliverables.projectId, r.project.id)));
  if (!row) return new NextResponse("Not found", { status: 404 });
  const v = row.v;
  const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" };
  if (v.bytes <= STREAM_MAX) {
    const buf = await readStored(v.fileKey);
    if (!buf) return new NextResponse("Not found", { status: 404 });
    const name = (v.name.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "_").slice(0, 60) || "file") + "." + v.fileKey.split(".").pop();
    const download = new URL(req.url).searchParams.has("download");
    return new NextResponse(new Uint8Array(buf), { headers: { ...headers, "Content-Type": v.mime || "application/octet-stream", "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${name}"`, ...(v.mime === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } : {}) } });
  }
  const res = NextResponse.redirect(new URL(v.fileUrl, req.url), 302);
  for (const [k, val] of Object.entries(headers)) res.headers.set(k, val);
  return res;
}
