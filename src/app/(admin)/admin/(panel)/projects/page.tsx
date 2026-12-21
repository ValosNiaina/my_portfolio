import Link from "next/link";
import { asc } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { Empty, PageHead } from "@/components/admin/ui";
import { ProjectsTable, SampleNotice } from "./ProjectsTable";
import { adminT, getAdminLang } from "@/lib/admin/i18n-server";

export default async function ProjectsPage({ searchParams }: PageProps<"/admin/projects">) {
  await requireAdminPage();
  const t = await adminT();
  const ln = await getAdminLang();
  const d = db();
  const [rows, imgs, cats] = await Promise.all([
    d.select().from(s.projects).orderBy(asc(s.projects.sort), asc(s.projects.id)),
    d.select({ projectId: s.projectImages.projectId, url: s.projectImages.url, sort: s.projectImages.sort }).from(s.projectImages).orderBy(asc(s.projectImages.sort)),
    d.select().from(s.projectCategories),
  ]);
  const list = rows.map((p) => ({
    id: p.id, title: p.titleEn, slug: p.slug, status: p.status, date: p.projectDate ?? "",
    category: ((c) => (c ? (ln === "fr" ? c.nameFr || c.nameEn : c.nameEn || c.nameFr) : t("No category")))(cats.find((c) => c.id === p.projectCategoryId)),
    cover: imgs.find((i) => i.projectId === p.id)?.url ?? null,
    images: imgs.filter((i) => i.projectId === p.id).length,
    sample: p.isSample,
    isCase: p.layout === "case",
    results: p.caseStudy?.results?.length ?? 0,
  }));
  const type = (await searchParams).type;
  const filter = type === "case" || type === "project" ? type : null;
  const shown = filter ? list.filter((p) => (filter === "case") === p.isCase) : list;
  const chip = (on: boolean) => `rounded-full border px-4 py-1.5 text-[14px] ${on ? "bg-[var(--soft)] text-[var(--soft-ink)] border-[var(--accent)]" : "border-[var(--line)] hover:border-[var(--accent)]"}`;
  const add = <Link href="/admin/projects/new" className="inline-flex items-center h-10 px-4 rounded-lg bg-[var(--accent-strong)] text-[var(--on-accent)] text-[14px] font-medium shadow-[var(--shadow)]">{t("New project")}</Link>;
  return (
    <>
      <PageHead title="Projects" sub="Only published projects appear on the website. Drag order = display order." actions={add} />
      {list.some((p) => p.sample) && <SampleNotice count={list.filter((p) => p.sample).length} />}
      {list.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2" data-testid="project-filters">
          <Link href="/admin/projects" className={chip(!filter)}>{t("All")} ({list.length})</Link>
          <Link href="/admin/projects?type=case" className={chip(filter === "case")}>{t("Case studies")} ({list.filter((p) => p.isCase).length})</Link>
          <Link href="/admin/projects?type=project" className={chip(filter === "project")}>{t("Simple projects")} ({list.filter((p) => !p.isCase).length})</Link>
          {filter && <span className="text-[13px] text-[var(--muted)]">{t("Show all projects to change the order.")}</span>}
        </div>
      )}
      {list.length === 0 ? <Empty text="No projects yet. Add your first real project." action={add} />
        : shown.length === 0 ? <Empty text="No project of this type yet." />
        : <ProjectsTable items={shown} canReorder={!filter} />}
    </>
  );
}
