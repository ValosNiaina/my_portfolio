import "server-only";
import { NextResponse } from "next/server";
import { requireAdmin, UnauthorizedError } from "@/lib/auth";
import { UploadError } from "@/lib/images/process";

export const FOLDERS = ["projects", "profile", "testimonials", "tools", "brands", "seo", "library", "downloads", "client"] as const;
export type Folder = (typeof FOLDERS)[number];
export const isFolder = (f: unknown): f is Folder => FOLDERS.includes(f as Folder);

/** Signed-in admin + same-origin request, and uniform error answers for every upload endpoint. */
export async function guarded(req: Request, fn: () => Promise<NextResponse>) {
  try {
    await requireAdmin();
    // same-origin check (defence in depth on top of SameSite cookies)
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== req.headers.get("host")) return NextResponse.json({ ok: false, error: "Bad origin" }, { status: 403 });
    return await fn();
  } catch (e) {
    if (e instanceof UnauthorizedError) return NextResponse.json({ ok: false, error: "Your session has expired. Please sign in again." }, { status: 401 });
    if (e instanceof UploadError) return NextResponse.json({ ok: false, error: e.message }, { status: 400 });
    console.error("[upload]", e);
    return NextResponse.json({ ok: false, error: "Upload failed. Please try again." }, { status: 500 });
  }
}
export const bad = (error: string) => NextResponse.json({ ok: false, error }, { status: 400 });
