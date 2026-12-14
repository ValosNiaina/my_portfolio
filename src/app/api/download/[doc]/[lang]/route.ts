import { NextResponse } from "next/server";
import { hasDb } from "@/db";
import { countDownload, downloadFile, isDoc, isLang } from "@/lib/downloads";

export const dynamic = "force-dynamic";

/**
 * Public CV / portfolio download. Only a PDF chosen in the dashboard (checked
 * at upload: real PDF, no scripts or attached files) is ever served. The
 * download is counted per day; nothing about the visitor is stored.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/download/[doc]/[lang]">) {
  const { doc, lang } = await ctx.params;
  if (!isDoc(doc) || !isLang(lang) || !hasDb()) return new NextResponse("Not found", { status: 404 });
  const file = await downloadFile(doc, lang);
  if (!file) return new NextResponse("Not found", { status: 404 });
  if (req.method === "GET") await countDownload(doc, lang, req.headers.get("user-agent") ?? "").catch((e) => console.warn("[download] not counted", e));
  const res = NextResponse.redirect(new URL(file.url, req.url), 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex");
  return res;
}
