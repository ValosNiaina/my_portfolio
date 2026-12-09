import "server-only";
import type { CatalogView, ProjectView } from "./data";
import type { ProjectCard, CategoryChip } from "@/components/home/Work";

export function toCards(projects: ProjectView[], catalog: CatalogView): ProjectCard[] {
  return projects.map((p) => {
    const c = catalog.find((x) => x.id === p.categoryId);
    return {
      id: p.id, slug: p.slug, titleEn: p.titleEn, titleFr: p.titleFr, categoryId: p.categoryId,
      categoryEn: c?.titleEn ?? "", categoryFr: c?.titleFr ?? "",
      year: p.projectDate ? p.projectDate.slice(0, 4) : "",
      cover: p.images[0]?.url ?? null,
    };
  });
}

export const toChips = (catalog: CatalogView): CategoryChip[] =>
  catalog.map((c) => ({ id: c.id, slug: c.slug, titleEn: c.titleEn, titleFr: c.titleFr }));
