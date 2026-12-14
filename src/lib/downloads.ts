import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, hasDb, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { todayMg } from "@/lib/revenue";

export const DOCS = ["cv", "portfolio"] as const;
export const LANGS = ["en", "fr"] as const;
export type Doc = (typeof DOCS)[number];
export type Lang = (typeof LANGS)[number];
export const isDoc = (x: unknown): x is Doc => DOCS.includes(x as Doc);
export const isLang = (x: unknown): x is Lang => LANGS.includes(x as Lang);

/** Public link: counts the download, then sends the file. */
export const downloadHref = (doc: Doc, lang: Lang) => `/api/download/${doc}/${lang}`;

/** Which documents the public site can offer (only files that are still in the library). */
export async function publicDownloads(): Promise<{ doc: Doc; lang: Lang }[]> {
  if (!hasDb() || process.env.PAGES_EXPORT) return [];
  try {
    const set = await getSetting("downloads");
    const wanted = DOCS.flatMap((doc) => LANGS.map((lang) => ({ doc, lang, key: set[doc]?.[lang] ?? null }))).filter((x) => !!x.key);
    if (!wanted.length) return [];
    const rows = await db().select({ key: s.media.key }).from(s.media).where(and(inArray(s.media.key, wanted.map((w) => w.key!)), eq(s.media.kind, "pdf")));
    const ok = new Set(rows.map((r) => r.key));
    return wanted.filter((w) => ok.has(w.key!)).map(({ doc, lang }) => ({ doc, lang }));
  } catch (e) {
    console.warn("[downloads] list failed", e);
    return [];
  }
}

/** The stored file behind a public link, or null. */
export async function downloadFile(doc: Doc, lang: Lang) {
  const key = (await getSetting("downloads"))[doc]?.[lang];
  if (!key) return null;
  const [m] = await db().select().from(s.media).where(and(eq(s.media.key, key), eq(s.media.kind, "pdf")));
  return m ?? null;
}

const BOT = /bot|crawl|spider|slurp|preview|fetch|curl|wget|python|httpclient|headless|lighthouse|facebookexternalhit|whatsapp|telegram|discord|skype/i;

/** One more download for that document and day. Nothing about the visitor is kept. */
export async function countDownload(doc: Doc, lang: Lang, userAgent: string) {
  if (!userAgent || BOT.test(userAgent)) return;
  await db().insert(s.downloadCounts).values({ doc, lang, day: todayMg(), count: 1 })
    .onConflictDoUpdate({ target: [s.downloadCounts.doc, s.downloadCounts.lang, s.downloadCounts.day], set: { count: sql`${s.downloadCounts.count} + 1` } });
}

/** Totals for the dashboard: all time and last 30 days, per document and language. */
export async function downloadStats() {
  const rows = (await db().execute(sql`
    select doc, lang, sum(count)::int as total,
      coalesce(sum(count) filter (where day > (now() at time zone 'Indian/Antananarivo')::date - 30), 0)::int as recent
    from download_counts group by doc, lang`)) as unknown as { doc: string; lang: string; total: number; recent: number }[];
  const out: Record<string, { total: number; recent: number }> = {};
  for (const r of rows) out[`${r.doc}:${r.lang}`] = { total: Number(r.total), recent: Number(r.recent) };
  return out;
}
