import { NextResponse } from "next/server";
import { hasDb } from "@/db";
import { isBot } from "@/lib/analytics/classify";
import { rateLimit } from "@/lib/ratelimit";
import { abuseCheck, applyReaction, keyed, logBlocked, prune, publicCounts, targetExists } from "@/lib/reactions/server";
import { TARGET, isReactionType } from "@/lib/reactions/types";

/**
 * Public reactions API.
 *  GET  ?t=profile,project:12   (header x-reactor: the browser's random id, optional)
 *  POST { target, type | null, rid }
 * The random id never leaves the server unhashed and is never returned.
 */
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
const ipOf = (h: Headers) => (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "unknown").trim();

export async function GET(req: Request) {
  if (!hasDb()) return json({ error: "unavailable" }, 503);
  const raw = new URL(req.url).searchParams.get("t") ?? "";
  const targets = [...new Set(raw.split(",").filter((t) => TARGET.test(t)))].slice(0, 80);
  const rid = req.headers.get("x-reactor") ?? "";
  try {
    const visitor = UUID.test(rid) ? await keyed(`r|${rid}`, 32) : null;
    return json(await publicCounts(targets, visitor));
  } catch (e) {
    console.error("[reactions] read failed", e);
    return json({ error: "failed" }, 500);
  }
}

export async function POST(req: Request) {
  if (!hasDb()) return json({ error: "unavailable" }, 503);
  const h = req.headers;
  const ua = h.get("user-agent") ?? "";
  if (isBot(ua)) return json({ error: "forbidden" }, 403);
  if (!(h.get("origin") ?? "").endsWith(h.get("host") ?? "\u0000")) return json({ error: "forbidden" }, 403);

  let body: { target?: unknown; type?: unknown; rid?: unknown };
  try {
    const text = await req.text();
    if (text.length > 500) return json({ error: "invalid" }, 400);
    body = JSON.parse(text);
  } catch { return json({ error: "invalid" }, 400); }
  const target = typeof body.target === "string" ? body.target : "";
  const rid = typeof body.rid === "string" ? body.rid : "";
  const type = body.type === null ? null : isReactionType(body.type) ? body.type : undefined;
  if (!TARGET.test(target) || !UUID.test(rid) || type === undefined) return json({ error: "invalid" }, 400);

  try {
    const [visitor, ipHash] = await Promise.all([keyed(`r|${rid}`, 32), keyed(`ip|${ipOf(h)}`, 16)]);
    if (!(await targetExists(target))) return json({ error: "not_found" }, 404);
    if (!(await rateLimit(`react:${ipHash}`, 20, 1))) {
      await logBlocked(target, visitor, ipHash, "burst", type);
      return json({ error: "rate" }, 429);
    }
    const abuse = await abuseCheck(target, visitor, ipHash);
    if (abuse) {
      await logBlocked(target, visitor, ipHash, abuse, type);
      return json({ error: abuse }, 429);
    }
    const result = await applyReaction(target, visitor, type, ipHash);
    if (Math.random() < 0.01) await prune();
    const fresh = await publicCounts([target], visitor);
    return json({ result, counts: fresh.counts[target], mine: fresh.mine[target] ?? null, mostLoved: fresh.mostLoved });
  } catch (e) {
    console.error("[reactions] write failed", e);
    return json({ error: "failed" }, 500);
  }
}
