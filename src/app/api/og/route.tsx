import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getPublishedProject, getSiteData } from "@/lib/data";
import { getDict } from "@/i18n/dictionaries";
import { isLocale, pick, type Locale } from "@/i18n/config";
import { DISCIPLINE_LABELS } from "@/i18n/disciplines";
import type { Discipline } from "@/content/samples";
import { siteBase } from "@/lib/seo";

/**
 * Share card (1200×630 PNG) for a public page or a project, in the site's own
 * typography (Inter Tight + Instrument Serif) and colours. Text only, from the
 * dictionary, the profile and the published project: nothing else is shown.
 */
const font = (f: string) => readFile(join(process.cwd(), "assets/fonts", f));
let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 600; style: "normal" | "italic" }[]> | null = null;
const loadFonts = () => (fonts ??= Promise.all([
  font("inter-tight-latin-400-normal.woff").then((data) => ({ name: "Inter Tight", data, weight: 400 as const, style: "normal" as const })),
  font("inter-tight-latin-ext-400-normal.woff").then((data) => ({ name: "Inter Tight", data, weight: 400 as const, style: "normal" as const })),
  font("inter-tight-latin-600-normal.woff").then((data) => ({ name: "Inter Tight", data, weight: 600 as const, style: "normal" as const })),
  font("inter-tight-latin-ext-600-normal.woff").then((data) => ({ name: "Inter Tight", data, weight: 600 as const, style: "normal" as const })),
  font("instrument-serif-latin-400-italic.woff").then((data) => ({ name: "Instrument Serif", data, weight: 400 as const, style: "italic" as const })),
  font("instrument-serif-latin-ext-400-italic.woff").then((data) => ({ name: "Instrument Serif", data, weight: 400 as const, style: "italic" as const })),
]));

const PAGES = ["home", "work", "services", "contact", "order", "privacy", "book"] as const;
type Page = (typeof PAGES)[number];
const plain = (s: string) => s.replace(/\*/g, "");
/** "*word*" parts of a dictionary title are shown in the serif italic accent, like on the site. */
const parts = (lines: string[]) => lines.join(" ").split(/(\*[^*]+\*)/).filter(Boolean).map((x) => ({ text: x.replace(/\*/g, ""), em: x.startsWith("*") }));

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const l = q.get("l") ?? "en";
  const locale: Locale = isLocale(l) ? l : "en";
  const t = getDict(locale);
  const [{ profile }, base] = await Promise.all([getSiteData(), siteBase()]);
  const role = locale === "fr" ? profile.role.fr : profile.role.en;

  let label = role;
  let title: { text: string; em: boolean }[];
  const slug = q.get("p");
  if (slug) {
    const r = await getPublishedProject(slug.slice(0, 200));
    if (!r) return new Response("Not found", { status: 404 });
    const d = DISCIPLINE_LABELS[r.project.discipline as Discipline];
    label = d ? pick(locale, d.en, d.fr) : t.work.label;
    title = [{ text: pick(locale, r.project.titleEn, r.project.titleFr), em: false }];
  } else {
    const s = (PAGES as readonly string[]).includes(q.get("s") ?? "") ? (q.get("s") as Page) : "home";
    const titles: Record<Page, { label: string; lines: string[] }> = {
      home: { label: profile.location, lines: [profile.artistName, `*${role}*`] },
      work: { label: t.work.label, lines: t.work.pageTitle },
      services: { label: plain(t.services.pageLabel), lines: t.services.pageTitle },
      contact: { label: t.contact.label, lines: t.contact.title },
      order: { label: t.nav.services, lines: [t.order.title] },
      privacy: { label: t.footer.privacy, lines: [t.footer.privacy] },
      book: { label: t.booking.label, lines: t.booking.title },
    };
    label = titles[s].label;
    title = parts(titles[s].lines);
  }
  const len = title.reduce((n, x) => n + x.text.length, 0);
  const size = len > 60 ? 64 : len > 34 ? 84 : 104;
  const host = base.replace(/^https?:\/\//, "");

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", background: "#0d0d0c", color: "#f1efe9", fontFamily: "Inter Tight" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 26, color: "#8d8b85" }}>
          <span style={{ color: "#f1efe9", fontWeight: 600 }}>{profile.artistName}</span>
          <span>{label}</span>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", fontSize: size, lineHeight: 1.02, letterSpacing: "-0.04em", fontWeight: 600, maxWidth: 1050 }}>
          {title.map((x, i) =>
            x.em ? (
              <span key={i} style={{ fontFamily: "Instrument Serif", fontStyle: "italic", fontWeight: 400, color: "#d9ff3f", letterSpacing: "-0.02em", marginRight: size * 0.25 }}>{x.text.trim()}</span>
            ) : (
              <span key={i} style={{ marginRight: size * 0.25 }}>{x.text.trim()}</span>
            ),
          )}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 24, color: "#8d8b85" }}>
          <span>{host}</span>
          <span style={{ display: "flex", width: 64, height: 6, background: "#d9ff3f", borderRadius: 3 }} />
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: await loadFonts(),
      headers: { "Cache-Control": "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800" },
    },
  );
}
