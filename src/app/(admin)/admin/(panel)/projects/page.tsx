import Link from "next/link";
import { asc } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { Empty, PageHead } from "@/components/admin/ui";
import { ProjectsTable, SampleNotice } from "./ProjectsTable";
import { adminT } from "@/lib/admin/i18n-server";

export default async function ProjectsPage() {
  await requireAdminPage();
  const t = await adminT();
  const d = db();
  const [rows, imgs, cats] = await Promise.all([
    d.select().from(s.projects).orderBy(asc(s.projects.sort), asc(s.projects.id)),
    d.select({ projectId: s.projectImages.projectId, url: s.projectImages.url, sort: s.projectImages.sort }).from(s.projectImages).orderBy(asc(s.projectImages.sort)),
    d.select().from(s.serviceCategories),
  ]);
  const list = rows.map((p) => ({
    id: p.id, title: p.titleEn, slug: p.slug, status: p.status, date: p.projectDate ?? "",
    category: cats.find((c) => c.id === p.categoryId)?.titleEn ?? "—",
    cover: imgs.find((i) => i.projectId === p.id)?.url ?? null,
    images: imgs.filter((i) => i.projectId === p.id).length,
    sample: p.isSample,
  }));
  const add = <Link href="/admin/projects/new" className="inline-flex items-center h-10 px-4 rounded-lg bg-[var(--accent-strong)] text-[var(--on-accent)] text-[14px] font-medium shadow-[var(--shadow)]">{t("New project")}</Link>;
  return (
    <>
      <PageHead title="Projects" sub="Only published projects appear on the website. Drag order = display order." actions={add} />
      {list.some((p) => p.sample) && <SampleNotice count={list.filter((p) => p.sample).length} />}
      {list.length === 0 ? <Empty text="No projects yet. Add your first real project." action={add} /> : <ProjectsTable items={list} />}
    </>
  );
}
