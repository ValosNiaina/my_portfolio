import { asc, count } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { PageHead } from "@/components/admin/ui";
import { CategoryManager } from "./CategoryManager";

export default async function ProjectCategoriesPage() {
  await requireAdminPage();
  const d = db();
  const [cats, projects, images] = await Promise.all([
    d.select().from(s.projectCategories).orderBy(asc(s.projectCategories.sort), asc(s.projectCategories.id)),
    d.select({ id: s.projects.id, cat: s.projects.projectCategoryId, status: s.projects.status }).from(s.projects),
    d.select({ projectId: s.projectImages.projectId, n: count() }).from(s.projectImages).groupBy(s.projectImages.projectId),
  ]);
  const imgs = new Map(images.map((r) => [r.projectId, r.n]));
  const published = projects.filter((p) => p.status === "published");
  const items = cats.map((c) => {
    const mine = projects.filter((p) => p.cat === c.id);
    const live = mine.filter((p) => p.status === "published");
    return {
      id: c.id, slug: c.slug, nameEn: c.nameEn, nameFr: c.nameFr, descriptionEn: c.descriptionEn, descriptionFr: c.descriptionFr,
      icon: c.icon, published: c.published, sort: c.sort, createdAt: c.createdAt.toISOString(),
      projects: mine.length, publishedProjects: live.length, images: live.reduce((a, p) => a + (imgs.get(p.id) ?? 0), 0),
    };
  });
  const without = published.filter((p) => p.cat === null).length;
  return (
    <>
      <PageHead
        title="Categories & filters"
        sub="Each published category is a filter on the public Work page, in this order. Every image of a published project (cover and gallery) appears under its project's category, and all of them under “All”."
      />
      <CategoryManager items={items} withoutCategory={without} totalImages={published.reduce((a, p) => a + (imgs.get(p.id) ?? 0), 0)} />
    </>
  );
}
