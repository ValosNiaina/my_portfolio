import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalog, getPublishedProject, getPublishedProjects } from "@/lib/data";
import { getDict } from "@/i18n/dictionaries";
import { locales, pick, type Locale } from "@/i18n/config";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { FinalCta } from "@/components/home/FinalCta";

export const dynamicParams = true; // build-pages switches this to false for the static export
export async function generateStaticParams() {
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
  return {
    title: pick(l, r.project.titleEn, r.project.titleFr),
    description: pick(l, r.project.summaryEn, r.project.summaryFr),
    alternates: { canonical: `/${l}/work/${slug}`, languages: { en: `/en/work/${slug}`, fr: `/fr/work/${slug}` } },
    openGraph: r.project.images[0] ? { images: [r.project.images[0].url] } : undefined,
  };
}

export default async function ProjectPage({ params }: PageProps<"/[locale]/work/[slug]">) {
  const { locale: raw, slug } = await params;
  const locale = raw as Locale;
  const t = getDict(locale);
  const [r, catalog] = await Promise.all([getPublishedProject(slug), getCatalog()]);
  if (!r) notFound();
  const { project: p, next } = r;
  const cat = catalog.find((c) => c.id === p.categoryId);
  const body = pick(locale, p.bodyEn, p.bodyFr).split(/\n{2,}/).filter((x) => x.trim());
  const date = p.projectDate ? new Date(p.projectDate + "T00:00:00").toLocaleDateString(locale === "fr" ? "fr-FR" : "en-US", { month: "long", year: "numeric" }) : "";
  const meta = [
    cat && [t.work.category, pick(locale, cat.titleEn, cat.titleFr)],
    p.client && [t.work.client, p.client],
    pick(locale, p.roleEn, p.roleFr) && [t.work.role, pick(locale, p.roleEn, p.roleFr)],
    date && [t.work.date, date],
    p.tools.length > 0 && [t.work.tools, p.tools.join(", ")],
  ].filter(Boolean) as [string, string][];

  return (
    <>
      <article>
        <header className="wrap pt-40 md:pt-52 pb-16">
          <Link href={`/${locale}/work`} className="label hover:text-[var(--ink)]">← {t.work.back}</Link>
          <RevealText as="h1" lines={[pick(locale, p.titleEn, p.titleFr)]} className="display mt-8" immediate delay={0.3} />
          {pick(locale, p.summaryEn, p.summaryFr) && (
            <p className="lead text-[var(--muted)] mt-10 max-w-[48ch]">{pick(locale, p.summaryEn, p.summaryFr)}</p>
          )}
        </header>

        {p.images[0] && (
          <Reveal className="wrap">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.images[0].url} alt={pick(locale, p.images[0].altEn, p.images[0].altFr) || pick(locale, p.titleEn, p.titleFr)}
              width={p.images[0].width ?? undefined} height={p.images[0].height ?? undefined} className="w-full h-auto" />
          </Reveal>
        )}

        <section className="wrap section grid gap-12 md:grid-cols-12">
          <dl className="md:col-span-4 grid gap-6 content-start">
            {meta.map(([k, v]) => (
              <div key={k} className="rule pt-4"><dt className="label">{k}</dt><dd className="mt-1">{v}</dd></div>
            ))}
            {p.links.length > 0 && (
              <div className="rule pt-4">
                <dt className="label">{t.work.links}</dt>
                <dd className="mt-1 flex flex-col gap-1">
                  {p.links.map((l) => (
                    <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-[var(--accent-text)]">{l.label || l.url} ↗</a>
                  ))}
                </dd>
              </div>
            )}
          </dl>
          <div className="md:col-span-7 md:col-start-6 grid gap-6">
            {body.map((para, i) => <Reveal key={i}><p className={i === 0 ? "lead" : "text-[var(--muted)]"}>{para}</p></Reveal>)}
          </div>
        </section>

        {p.images.length > 1 && (
          <section className="wrap pb-24 grid gap-8 md:grid-cols-2">
            {p.images.slice(1).map((img, i) => (
              <Reveal key={img.id} className={p.images.length - 1 === 1 || (i === 0 && (p.images.length - 1) % 2 === 1) ? "md:col-span-2" : ""}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt={pick(locale, img.altEn, img.altFr) || pick(locale, p.titleEn, p.titleFr)}
                  width={img.width ?? undefined} height={img.height ?? undefined} className="w-full h-auto" loading="lazy" />
              </Reveal>
            ))}
          </section>
        )}
      </article>

      {next && (
        <Link href={`/${locale}/work/${next.slug}`} className="group block wrap py-24 rule">
          <p className="label mb-4">{t.work.next}</p>
          <p className="h2 transition-opacity group-hover:opacity-60">{pick(locale, next.titleEn, next.titleFr)} →</p>
        </Link>
      )}
      <FinalCta />
    </>
  );
}
