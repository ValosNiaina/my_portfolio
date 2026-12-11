import { NextResponse } from "next/server";
import { requireAdmin, UnauthorizedError } from "@/lib/auth";
import { saveImage, saveLogo, UploadError } from "@/lib/storage";

const FOLDERS = ["projects", "profile", "testimonials", "tools", "brands"] as const;

/** Authenticated image upload. Returns the stored image's public URL and key. */
export async function POST(req: Request) {
  try {
    await requireAdmin();
    // same-origin check (defence in depth on top of SameSite cookies)
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== req.headers.get("host")) return NextResponse.json({ ok: false, error: "Bad origin" }, { status: 403 });
    const form = await req.formData();
    const folder = String(form.get("folder"));
    if (!FOLDERS.includes(folder as (typeof FOLDERS)[number])) return NextResponse.json({ ok: false, error: "Bad folder" }, { status: 400 });
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ ok: false, error: "No file" }, { status: 400 });
    const img = folder === "brands"
      ? await saveLogo(file)
      : await saveImage(file, folder as Exclude<(typeof FOLDERS)[number], "brands">, folder === "projects" ? 2400 : 1200);
    return NextResponse.json({ ok: true, ...img });
  } catch (e) {
    if (e instanceof UnauthorizedError) return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401 });
    if (e instanceof UploadError) return NextResponse.json({ ok: false, error: e.message }, { status: 400 });
    console.error("[upload]", e);
    return NextResponse.json({ ok: false, error: "Upload failed" }, { status: 500 });
  }
}
