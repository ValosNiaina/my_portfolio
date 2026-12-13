import { NextResponse } from "next/server";
import { getSetting } from "@/lib/data";
import { buildQuotePdf, quoteFileName, quoteLines, verifyQuoteToken } from "@/lib/quotes";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

const page = (status: number, en: string, fr: string) => new NextResponse(
  `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Quote · Devis</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0d0d0c;color:#f1efe9;font:16px/1.6 system-ui,sans-serif;padding:24px">
<div style="max-width:440px"><p style="font-size:20px;font-weight:600;margin:0 0 8px">${fr}</p><p style="color:#8d8b85;margin:0">${en}</p></div></body></html>`,
  { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } },
);

/**
 * The client's private link to a quote PDF: /api/quote?t=<signed token>.
 * Refused when the signature is wrong, the link expired, or the quote was put back to draft.
 */
export async function GET(req: Request) {
  if (!(await rateLimit(`quote:${await clientIp()}`, 60, 10))) return page(429, "Too many requests. Try again in a few minutes.", "Trop de demandes. Réessayez dans quelques minutes.");
  const token = new URL(req.url).searchParams.get("t") ?? "";
  const v = await verifyQuoteToken(token.slice(0, 400));
  if (!v.ok) {
    if (v.reason === "expired") return page(410, "This link has expired. Ask for a new one.", "Ce lien a expiré. Demandez-en un nouveau.");
    if (v.reason === "revoked") return page(410, "This quote has been updated. Ask for the new link.", "Ce devis a été modifié. Demandez le nouveau lien.");
    return page(404, "This link is not valid.", "Ce lien n'est pas valide.");
  }
  const q = v.quote;
  const [lines, profile, settings] = await Promise.all([quoteLines(q.id), getSetting("profile"), getSetting("quotes")]);
  const bytes = await buildQuotePdf(q, lines, profile, settings);
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${quoteFileName(q)}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
    },
  });
}
