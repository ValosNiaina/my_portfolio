import { pageMeta } from "@/lib/seo";
import type { Metadata } from "next";
import { getProjectCategories, getPublishedProjects } from "@/lib/data";
import { getDict } from "@/i18n/dictionaries";
import { pick, type Locale } from "@/i18n/config";
import { categoryLabel } from "@/lib/project-categories-core";
import { WorkExplorer, type WorkItem } from "@/components/work/WorkExplorer";
import { FinalCta } from "@/components/home/FinalCta";

export async function generateMetadata({ params }: PageProps<"/[locale]/work">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  return pageMeta(locale, "/work", { title: getDict(locale).nav.work, description: getDict(locale).seo.work, page: "work" });
}

export default async function WorkPage({ params }: PageProps<"/[locale]/work">) {
  const locale = (await params).locale as Locale;
  const t = getDict(locale);
  const [projects, categories] = await Promise.all([getPublishedProjects(), getProjectCategories()]);
  // Every image of a published project (cover + detail-page images, same rows as the project page)
  // becomes its own tile, filed under the project's category and linking to the project.
  const items: WorkItem[] = projects.flatMap((p, i): WorkItem[] => {
    const base = {
      projectId: p.id, slug: p.slug, n: i + 1, href: `/${locale}/work/${p.slug}`,
      title: pick(locale, p.titleEn, p.titleFr), discipline: p.category?.published ? p.category.slug : null, disciplineLabel: categoryLabel(p.category, locale), isCase: p.layout === "case",
    };
    if (!p.images.length) return [{ ...base, id: -p.id, cover: null }];
    return p.images.map((img) => ({
      ...base, id: img.id,
      cover: { url: img.url, w: img.width ?? 1200, h: img.height ?? 900, alt: pick(locale, img.altEn, img.altFr) },
    }));
  });
  return (
    <>
      <h1 className="sr-only">{t.work.pageTitle.join(" ").replace(/\*/g, "")}</h1>
      <WorkExplorer
        items={items}
        disciplines={categories.filter((c) => c.published).map((c) => ({
          key: c.slug, label: categoryLabel(c, locale), icon: c.icon, description: pick(locale, c.descriptionEn, c.descriptionFr),
        }))}
        labels={t.work.explorer}
      />
      <FinalCta />
    </>
  );
}
