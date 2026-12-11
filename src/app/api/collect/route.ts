import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db, hasDb, schema as s } from "@/db";
import * as c from "@/lib/analytics/classify";

/**
 * First-party, cookieless page-view collector.
 *  POST { t: "pv", id, path, ref?, utm?, nav? }  -> records a page view
 *  POST { t: "hb", id, ms, vid? }                 -> engaged time + "still here"
 *  POST { t: "ev", id, vid, type, label, target? } -> interaction (consented visitors only)
 * `vid` is a random id kept in the browser only after the visitor accepted analytics.
 * Stores no IP, no cookie, no personal data. Bots, previews/dev deployments
 * and the signed-in owner (dashboard session cookie) are not counted.
 */
export const dynamic = "force-dynamic";

const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ENGAGED = 30 * 60_000; // cap one view at 30 minutes of engaged time

const enabled = () =>
  hasDb() && (process.env.VERCEL_ENV === "production" || process.env.ANALYTICS_ENABLED === "1") && process.env.ANALYTICS_ENABLED !== "0";

let salt: string | null = null;
/** Secret used to hash visitors; created once and kept in the settings table. */
async function secret() {
  if (salt) return salt;
  const [row] = await db().select().from(s.settings).where(eq(s.settings.key, "analytics_secret"));
  if (row) return (salt = (row.value as { v: string }).v);
  const v = randomBytes(32).toString("hex");
  await db().insert(s.settings).values({ key: "analytics_secret", value: { v } }).onConflictDoNothing();
  const [again] = await db().select().from(s.settings).where(eq(s.settings.key, "analytics_secret"));
  return (salt = (again.value as { v: string }).v);
}

export async function POST(req: Request) {
  if (!enabled()) return done();
  const h = req.headers;
  const ua = h.get("user-agent") ?? "";
  if (c.isBot(ua)) return done();
  if (h.get("cookie")?.includes("vn_session=") && process.env.ANALYTICS_COUNT_ADMIN !== "1") return done(); // the owner's own visits
  const sameOrigin = (h.get("origin") ?? "").endsWith(h.get("host") ?? "\u0000");
  if (!sameOrigin) return done();

  let body: { t?: string; id?: string; path?: string; ref?: string; utm?: string; nav?: boolean; ms?: number; vid?: string; type?: string; label?: string; target?: string };
  try {
    const text = await req.text();
    if (text.length > 2000) return done();
    body = JSON.parse(text);
  } catch { return done(); }
  if (!body.id || !UUID.test(body.id)) return done();
  const vid = body.vid && UUID.test(body.vid) ? body.vid : null;

  try {
    if (body.t === "hb") {
      const ms = Math.max(0, Math.min(MAX_ENGAGED, Math.round(Number(body.ms) || 0)));
      await db().update(s.analyticsPageviews)
        .set({ lastSeen: new Date(), engagedMs: sql`greatest(${s.analyticsPageviews.engagedMs}, ${ms})`, ...(vid ? { vid: sql`coalesce(${s.analyticsPageviews.vid}, ${vid})` } : {}) })
        .where(and(eq(s.analyticsPageviews.id, body.id), gt(s.analyticsPageviews.ts, new Date(Date.now() - 86_400_000))));
      return done();
    }
    if (body.t === "ev") {
      const type = String(body.type ?? "");
      if (!vid || !["click", "service_interest"].includes(type)) return done();
      const path = String(body.path ?? "").slice(0, 300);
      await db().insert(s.analyticsEvents).values({
        vid, pageviewId: body.id, type, path: path.startsWith("/") ? path : "/",
        label: String(body.label ?? "").replace(/\s+/g, " ").trim().slice(0, 80) || type,
        target: body.target ? String(body.target).slice(0, 200) : null,
      });
      return done();
    }
    if (body.t !== "pv") return done();
    const path = String(body.path ?? "");
    if (!path.startsWith("/") || path.length > 300 || path.startsWith("/admin") || path.startsWith("/api")) return done();

    const host = h.get("host") ?? "";
    const src = body.nav ? { source: "internal" as const, referrer: null } : c.source(body.ref ? String(body.ref).slice(0, 500) : null, host, body.utm ? String(body.utm) : null);
    const ip = (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "").trim();
    const day = new Date().toISOString().slice(0, 10);
    const visitor = createHash("sha256").update(`${await secret()}|${day}|${ip}|${ua}`).digest("hex").slice(0, 24);
    const country = (h.get("x-vercel-ip-country") || "").toUpperCase().slice(0, 2) || null;
    let city: string | null = null;
    try { city = decodeURIComponent(h.get("x-vercel-ip-city") || "").slice(0, 80) || null; } catch {}

    await db().insert(s.analyticsPageviews).values({
      id: body.id, path, visitor, vid, source: src.source, referrer: src.referrer, country, city,
      device: c.device(ua), browser: c.browser(ua), os: c.os(ua),
    }).onConflictDoNothing(); // the same view id is never counted twice

    // keep about 13 months of data (Neon free tier friendly)
    if (Math.random() < 0.002) {
      const cutoff = new Date(Date.now() - 400 * 86_400_000);
      await db().delete(s.analyticsPageviews).where(lt(s.analyticsPageviews.ts, cutoff));
      await db().delete(s.analyticsEvents).where(lt(s.analyticsEvents.ts, cutoff));
    }
  } catch (e) {
    console.warn("[analytics] collect failed", e);
  }
  return done();
}
