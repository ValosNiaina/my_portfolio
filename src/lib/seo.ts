import "server-only";
import type { Metadata } from "next";
import { defaultSite } from "@/content/defaults";
import { getSetting } from "@/lib/data";
import type { Locale } from "@/i18n/config";

/**
 * Public address used in canonical links, the sitemap and share cards.
 * The dashboard value wins; while it is still the GitHub Pages default and the
 * site runs on Vercel production, the Vercel production domain is used instead,
 * so search engines are never sent to the old static copy.
 */
export async function siteBase(): Promise<string> {
  const { siteUrl } = await getSetting("site");
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url = siteUrl === defaultSite.siteUrl && process.env.VERCEL_ENV === "production" && prod ? `https://${prod}` : siteUrl;
  return url.replace(/\/+$/, "");
}

/** Preview/development deployments on Vercel are never indexed; neither is the site when the owner turns indexing off. */
export const isIndexableDeployment = () => !process.env.VERCEL || process.env.VERCEL_ENV === "production";

export async function indexingAllowed() {
  if (!isIndexableDeployment()) return false;
  return (await getSetting("seo")).indexing;
}

/** canonical + hreflang (en, fr, x-default) for a public path without locale, e.g. "" or "/work/slug". */
export function alternates(locale: Locale, path: string): Metadata["alternates"] {
  return {
    canonical: `/${locale}${path}`,
    languages: { en: `/en${path}`, fr: `/fr${path}`, "x-default": path || "/" },
  };
}

/** Generated share card for a page (see /api/og). */
export function ogImage(locale: Locale, opts: { page?: string; slug?: string }) {
  if (process.env.PAGES_EXPORT === "1") return null; // the static copy has no server to draw it
  const q = new URLSearchParams({ l: locale, ...(opts.slug ? { p: opts.slug } : { s: opts.page ?? "home" }) });
  return `/api/og?${q}`;
}

/** JSON for a <script type="application/ld+json">: "<", ">" and "&" escaped so text can never close the tag. */
export function jsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

export const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

/**
 * Metadata for an inner public page: canonical + hreflang, and its own share
 * card (title, description, generated image), so a shared link never shows the
 * home page's texts.
 */
export async function pageMeta(locale: Locale, path: string, o: { title: string; description?: string; page?: string; slug?: string; image?: { url: string; width?: number; height?: number; alt?: string } | null; noindex?: boolean }): Promise<Metadata> {
  const { artistName } = await getSetting("profile");
  const fr = locale === "fr";
  const gen = ogImage(locale, { page: o.page, slug: o.slug });
  const image = o.image ?? (gen ? { url: gen, width: 1200, height: 630, alt: o.title } : null);
  const images = image ? [image] : undefined;
  const description = o.description ? clip(o.description, 300) : undefined;
  return {
    title: o.title,
    ...(description ? { description } : {}),
    alternates: alternates(locale, path),
    openGraph: {
      title: `${o.title} · ${artistName}`, ...(description ? { description } : {}), url: `/${locale}${path}`,
      type: o.slug ? "article" : "website", locale: fr ? "fr_FR" : "en_US", alternateLocale: fr ? "en_US" : "fr_FR", siteName: artistName, images,
    },
    twitter: { card: "summary_large_image", title: `${o.title} · ${artistName}`, ...(description ? { description } : {}), images },
    ...(o.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
