import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { PageHead } from "@/components/admin/ui";
import { ProjectForm, type ProjectDraft } from "./ProjectForm";
import { adminT, getAdminLang } from "@/lib/admin/i18n-server";

export default async function EditProject({ params }: PageProps<"/admin/projects/[id]">) {
  await requireAdminPage();
  const t = await adminT();
  const raw = (await params).id;
  const d = db();
  const ln = await getAdminLang();
  const cats = (await d.select().from(s.projectCategories).orderBy(asc(s.projectCategories.sort), asc(s.projectCategories.id)))
    .map((c) => ({ id: c.id, title: ln === "fr" ? c.nameFr || c.nameEn : c.nameEn || c.nameFr, published: c.published }));
  let draft: ProjectDraft;
  if (raw === "new") {
    draft = { id: null, slug: "", status: "draft", projectCategoryId: null, layout: "project", titleEn: "", titleFr: "", summaryEn: "", summaryFr: "", bodyEn: "", bodyFr: "",
      roleEn: "", roleFr: "", client: "", projectDate: "", tools: [], links: [], images: [], caseStudy: { en: {}, fr: {}, results: [] }, seo: {} };
  } else {
    const id = Number(raw);
    if (!Number.isInteger(id)) notFound();
    const p = await d.query.projects.findFirst({ where: eq(s.projects.id, id) });
    if (!p) notFound();
    const imgs = await d.select().from(s.projectImages).where(eq(s.projectImages.projectId, id)).orderBy(asc(s.projectImages.sort));
    draft = { ...p, seo: p.seo ?? {}, caseStudy: { en: p.caseStudy?.en ?? {}, fr: p.caseStudy?.fr ?? {}, results: p.caseStudy?.results ?? [] }, layout: p.layout === "case" ? "case" : "project", projectDate: p.projectDate ?? "", images: imgs.map(({ url, key, width, height, altEn, altFr }) => ({ url, key, width, height, altEn, altFr })) };
  }
  return (
    <>
      <Link href="/admin/projects" className="text-[14px] text-[var(--muted)] hover:text-[var(--ink)]">← {t("Projects")}</Link>
      <PageHead title={draft.id ? `${t("Edit")}: ${draft.titleEn}` : t("New project")} />
      <ProjectForm initial={draft} categories={cats} />
    </>
  );
}
