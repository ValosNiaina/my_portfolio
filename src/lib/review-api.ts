import "server-only";
import { NextResponse } from "next/server";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { hashToken, projectByToken, type ClientProject } from "@/lib/review";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
export const fail = (error: string, status = 400) => json({ ok: false, error }, status);
export const done = (body: Record<string, unknown> = {}) => json({ ok: true, ...body });

/**
 * Checks for every client action: same-origin request, valid and unexpired
 * link, project still open, and a rate limit per link and per address.
 */
export async function clientWrite(req: Request, token: string, fn: (p: ClientProject) => Promise<NextResponse>) {
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== req.headers.get("host")) return fail("bad_origin", 403);
  const r = await projectByToken(token);
  if (r.state !== "ok") return fail(r.state, r.state === "expired" ? 410 : 404);
  if (r.project.status === "closed") return fail("closed", 403);
  const okLink = await rateLimit(`review:${hashToken(token).slice(0, 24)}`, 60, 60);
  const okIp = await rateLimit(`review-ip:${await clientIp()}`, 80, 60);
  if (!okLink || !okIp) return fail("rate", 429);
  return fn(r.project);
}
