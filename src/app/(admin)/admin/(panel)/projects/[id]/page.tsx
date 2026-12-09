import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { PageHead } from "@/components/admin/ui";
import { DISCIPLINES, type Discipline } from "@/content/samples";
import { ProjectForm, type ProjectDraft } from "./ProjectForm";

export default async function EditProject({ params }: PageProps<"/admin/projects/[id]">) {
  await requireAdminPage();
  const raw = (await params).id;
  const d = db();
  const cats = await d.select({ id: s.serviceCategories.id, title: s.serviceCategories.titleEn }).from(s.serviceCategories).orderBy(asc(s.serviceCategories.sort));
  let draft: ProjectDraft;
  if (raw === "new") {
    draft = { id: null, slug: "", status: "draft", categoryId: cats[0]?.id ?? null, layout: "project", discipline: "brand", titleEn: "", titleFr: "", summaryEn: "", summaryFr: "", bodyEn: "", bodyFr: "",
      roleEn: "", roleFr: "", client: "", projectDate: "", tools: [], links: [], images: [] };
  } else {
    const id = Number(raw);
    if (!Number.isInteger(id)) notFound();
    const p = await d.query.projects.findFirst({ where: eq(s.projects.id, id) });
    if (!p) notFound();
    const imgs = await d.select().from(s.projectImages).where(eq(s.projectImages.projectId, id)).orderBy(asc(s.projectImages.sort));
    draft = { ...p, layout: p.layout === "case" ? "case" : "project", discipline: (DISCIPLINES as readonly string[]).includes(p.discipline) ? (p.discipline as Discipline) : "brand", projectDate: p.projectDate ?? "", images: imgs.map(({ url, key, width, height, altEn, altFr }) => ({ url, key, width, height, altEn, altFr })) };
  }
  return (
    <>
      <Link href="/admin/projects" className="text-[14px] text-[var(--muted)] hover:text-[var(--ink)]">← Projects</Link>
      <PageHead title={draft.id ? `Edit: ${draft.titleEn}` : "New project"} />
      <ProjectForm initial={draft} categories={cats} />
    </>
  );
}
