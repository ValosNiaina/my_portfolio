import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/auth";
import { createBackup, unpack } from "@/lib/backup";
import { logActivity } from "@/lib/audit";
import { refreshAdmin } from "@/lib/revalidate";

export const dynamic = "force-dynamic";
const MAX = 4 * 1024 * 1024; // Vercel accepts 4.5 MB per request

/** Private: add a downloaded backup file to the list, so it can be previewed and restored. Nothing is restored here. */
export async function POST(req: Request) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file received." }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "This file is too large (4 MB maximum)." }, { status: 400 });
  let parsed;
  try { parsed = unpack(Buffer.from(await file.arrayBuffer())); } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "This file is not a backup of this site." }, { status: 400 });
  }
  const r = await createBackup("uploaded", admin.email, parsed);
  if (!r.ok) return NextResponse.json({ error: "The backup could not be saved." }, { status: 500 });
  await logActivity({ actor: admin.email, module: "backups", action: "upload", entityId: r.id, target: `File from ${parsed.createdAt.slice(0, 10)}` });
  refreshAdmin();
  return NextResponse.json({ ok: true, id: r.id });
}
