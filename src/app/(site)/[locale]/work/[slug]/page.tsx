import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedProject, getPublishedProjects, getSiteData } from "@/lib/data";
import { getDict } from "@/i18n/dictionaries";
import { locales, pick, type Locale } from "@/i18n/config";
import type { Discipline } from "@/content/samples";
import { DISCIPLINE_LABELS } from "@/i18n/disciplines";
import { parseBody, placedImages } from "@/lib/body";
import { ProjectDetail, type DetailImage } from "@/components/work/ProjectDetail";
import { jsonLd, pageMeta, siteBase } from "@/lib/seo";

export const dynamicParams = true; // build-pages switches this to false for the static export
// Pages read the visitor's currency (cookie + country) through the layout, so on the server they
// render per request. Only the static export (GitHub Pages) pre-builds every project page:
// build-pages turns the line below into an export.
// export { staticParams as generateStaticParams };
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- exported only in the static export
async function staticParams() {
  const ps = await getPublishedProjects();
  const params = locales.flatMap((locale) => ps.map((p) => ({ locale, slug: p.slug })));
  // a static export needs at least one entry; this placeholder renders a 404
  return params.length || process.env.PAGES_EXPORT !== "1" ? params : [{ locale: "en", slug: "_" }];
}

export async function generateMetadata({ params }: PageProps<"/[locale]/work/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const r = await getPublishedProject(slug);
  if (!r) return {};
  const l = locale as Locale;
  const p = r.project;
  const seo = p.seo ?? {};
  const img = p.images[0];
  return pageMeta(l, `/work/${slug}`, {
    title: (l === "fr" ? seo.titleFr : seo.titleEn) || pick(l, p.titleEn, p.titleFr),
    description: (l === "fr" ? seo.descriptionFr : seo.descriptionEn) || pick(l, p.summaryEn, p.summaryFr),
    slug,
    image: img ? { url: img.url, width: img.width ?? undefined, height: img.height ?? undefined, alt: pick(l, img.altEn, img.altFr) || pick(l, p.titleEn, p.titleFr) } : null,
    // fictional sample projects stay out of search results
    noindex: p.isSample,
  });
}

export default async function ProjectPage({ params }: PageProps<"/[locale]/work/[slug]">) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  const t = getDict(locale);
  const [r, site] = await Promise.all([getPublishedProject(slug), getSiteData()]);
  if (!r) notFound();
  const { project: p, next, n, nextN } = r;
  const dl = (d: string) => {
    const x = DISCIPLINE_LABELS[d as Discipline];
    return x ? pick(locale, x.en, x.fr) : d;
  };
  const img = (i: (typeof p.images)[number]): DetailImage => ({ url: i.url, w: i.width ?? 1600, h: i.height ?? 1100, alt: pick(locale, i.altEn, i.altFr) });
  const isCase = p.layout === "case";
  const sections = parseBody(pick(locale, p.bodyEn, p.bodyFr));
  // structured case study: each filled section becomes a titled section of the page (side menu);
  // the text uses the same syntax as the main text (paragraphs, "- " bullets, {{image n}})
  const cs = p.caseStudy ?? { en: {}, fr: {}, results: [] };
  const lang = locale === "fr" ? cs.fr : cs.en;
  const other = locale === "fr" ? cs.en : cs.fr;
  const extra = isCase ? (["objectives", "challenges", "process", "solution"] as const).flatMap((k) => {
    const text = (lang[k] || other[k] || "").trim();
    if (!text) return [];
    const blocks = parseBody(text.replace(/^##\s+/gm, "")).flatMap((x) => x.blocks);
    return blocks.length ? [{ id: `cs-${k}`, title: t.work.cs[k], blocks }] : [];
  }) : [];
  const results = isCase ? (cs.results ?? []).filter((r) => r.value.trim()).map((r) => ({
    value: r.value, label: pick(locale, r.labelEn, r.labelFr) || r.labelEn || r.labelFr, source: r.source,
  })) : [];
  if (extra.length || results.length) {
    // the first titled section is shown in the page header: keep the body there under "Overview"
    if (!sections.some((x) => x.title)) sections.push({ id: "overview", title: t.work.cs.overview, blocks: [] });
    sections.push(...extra);
    if (results.length) sections.push({ id: "cs-results", title: t.work.cs.results, blocks: [] });
  }
  const placed = placedImages(sections);
  const images = p.images.map(img);
  const gallery = images.map((_, i) => i).filter((i) => i > 0 && !placed.has(i));
  const role = pick(locale, p.roleEn, p.roleFr);
  const credits = [
    { k: t.work.design, v: site.profile.artistName },
    ...(role ? [{ k: t.work.role, v: role }] : []),
    ...(p.client ? [{ k: t.work.client, v: p.client }] : []),
    ...(p.projectDate ? [{ k: t.work.year, v: p.projectDate.slice(0, 4) }] : []),
    ...(p.tools.length && p.layout !== "case" ? [{ k: t.work.tools, v: p.tools.join(", ") }] : []),
  ];
  const base = await siteBase();
  const abs = (u: string) => (/^https?:\/\//.test(u) ? u : base + u);
  // schema.org CreativeWork for real projects only (never for the fictional samples)
  const ld = p.isSample ? null : {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: pick(locale, p.titleEn, p.titleFr),
    ...(pick(locale, p.summaryEn, p.summaryFr) ? { description: pick(locale, p.summaryEn, p.summaryFr) } : {}),
    url: `${base}/${locale}/work/${p.slug}`,
    inLanguage: locale,
    genre: dl(p.discipline),
    ...(p.images.length ? { image: p.images.slice(0, 4).map((i) => abs(i.url)) } : {}),
    ...(p.projectDate ? { dateCreated: p.projectDate } : {}),
    ...(p.tools.length ? { keywords: p.tools.join(", ") } : {}),
    creator: { "@type": "Person", "@id": `${base}/#person`, name: site.profile.artistName },
  };
  return (
    <>
    {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />}
    <ProjectDetail
      id={p.id}
      reactTitle={t.reactions.projectTitle}
      n={n}
      title={pick(locale, p.titleEn, p.titleFr)}
      summary={pick(locale, p.summaryEn, p.summaryFr)}
      disciplineLabel={dl(p.discipline)}
      isCase={isCase}
      results={results}
      workHref={`/${locale}/work`}
      sections={sections}
      images={images}
      gallery={gallery}
      credits={credits}
      tools={p.tools}
      links={p.links}
      next={next ? { href: `/${locale}/work/${next.slug}`, n: nextN, title: pick(locale, next.titleEn, next.titleFr), disciplineLabel: dl(next.discipline), cover: next.images[0] ? img(next.images[0]) : null } : null}
      labels={{
        allWork: t.work.allWork, caseStudies: t.work.caseStudies, caseStudy: t.work.explorer.caseStudy, info: t.work.info, credits: t.work.credits,
        next: t.work.nextLabel, contents: t.work.contents, overview: "", visit: t.work.visit, work: t.work.explorer.work, source: t.work.cs.source, gallery: t.work.gallery,
      }}
    />
    </>
  );
}
