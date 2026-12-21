"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { saveProject } from "@/lib/admin/project-actions";
import type { Layout } from "@/content/samples";
import type { CaseSections, CaseStudy, ProjectSeo } from "@/db/schema";
import Link from "next/link";
import { Bilingual, Button, Card, Field, Input, Select, UploadButton, useAction, useT, type Uploaded } from "@/components/admin/ui";

type Img = { url: string; key: string; width: number | null; height: number | null; altEn: string; altFr: string };
export type ProjectDraft = {
  id: number | null; slug: string; status: "draft" | "published"; projectCategoryId: number | null; layout: Layout;
  titleEn: string; titleFr: string; summaryEn: string; summaryFr: string; bodyEn: string; bodyFr: string;
  roleEn: string; roleFr: string; client: string; projectDate: string; tools: string[]; links: { label: string; url: string }[]; images: Img[];
  caseStudy: CaseStudy;
  seo: ProjectSeo;
};

const CASE_KEYS = [
  { k: "objectives", label: "Objectives", hint: "What the client wanted to achieve." },
  { k: "challenges", label: "Challenges", hint: "Constraints, problems to solve." },
  { k: "process", label: "Process", hint: "How you worked: research, sketches, iterations…" },
  { k: "solution", label: "Solution", hint: "What you delivered and why it works." },
] as const;

const slugify = (v: string) =>
  v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

export function ProjectForm({ initial, categories }: { initial: ProjectDraft; categories: { id: number; title: string; published: boolean }[] }) {
  const [p, setP] = useState(initial);
  const [toolText, setToolText] = useState(initial.tools.join(", "));
  const [dirty, setDirty] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const { run, pending, fields } = useAction();
  const router = useRouter();
  const t = useT();
  const set = <K extends keyof ProjectDraft>(k: K, v: ProjectDraft[K]) => { setP((x) => ({ ...x, [k]: v })); setDirty(true); };

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const moveImg = (from: number, to: number) => {
    if (to < 0 || to >= p.images.length || from === to) return;
    const imgs = [...p.images];
    const [m] = imgs.splice(from, 1);
    imgs.splice(to, 0, m);
    set("images", imgs);
  };

  const save = (status: "draft" | "published") => {
    const tools = toolText.split(",").map((x) => x.trim()).filter(Boolean);
    run(() => saveProject({ ...p, status, tools }), status === "published" ? "Saved and published." : "Saved as draft.", (r) => {
      setDirty(false);
      setP((x) => ({ ...x, status }));
      const id = r.ok ? (r.data as { id: number } | undefined)?.id : undefined;
      if (!p.id && id) router.replace(`/admin/projects/${id}`);
    });
  };

  const f = (k: string) => fields[k];

  return (
    <div className="grid gap-6">
      <Card title="Basics">
        <div className="grid gap-5">
          <Bilingual label="Title" en={p.titleEn} fr={p.titleFr} errorEn={f("titleEn")}
            onEn={(v) => { set("titleEn", v); if (!p.id && (!p.slug || p.slug === slugify(p.titleEn))) set("slug", slugify(v)); }}
            onFr={(v) => set("titleFr", v)} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="URL slug" hint={`/work/${p.slug || "…"}`} error={f("slug")}>
              <Input value={p.slug} onChange={(e) => set("slug", slugify(e.target.value))} aria-invalid={!!f("slug")} />
            </Field>
            <Field label="Project date" error={f("projectDate")}>
              <Input type="date" value={p.projectDate} onChange={(e) => set("projectDate", e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Client" hint="Leave empty if confidential."><Input value={p.client} onChange={(e) => set("client", e.target.value)} /></Field>
            <Field label="Tools & technologies" hint="Comma separated, e.g. Figma, Illustrator"><Input value={toolText} onChange={(e) => { setToolText(e.target.value); setDirty(true); }} /></Field>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Category" error={f("projectCategoryId")}
              hint={t("Every image of this project (cover and gallery) appears under this filter on the Work page.")}>
              <Select value={p.projectCategoryId ?? ""} onChange={(e) => set("projectCategoryId", e.target.value ? Number(e.target.value) : null)} data-testid="project-category" aria-invalid={!!f("projectCategoryId")}>
                <option value="">— {t("Choose a category")} —</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.title}{c.published ? "" : ` (${t("hidden")})`}</option>)}
              </Select>
              <Link href="/admin/project-categories" className="mt-1.5 inline-block text-[12px] text-[var(--accent-text)] hover:underline">{t("Manage categories & filters")}</Link>
            </Field>
            <Field label="Page layout" hint="Case study = long page with a side menu (the case study sections below, and “## ” headings in the main text).">
              <Select value={p.layout} onChange={(e) => set("layout", e.target.value as Layout)}>
                <option value="project">{t("Project (images + info)")}</option>
                <option value="case">{t("Case study")}</option>
              </Select>
            </Field>
          </div>
          <Bilingual label="Your role" en={p.roleEn} fr={p.roleFr} onEn={(v) => set("roleEn", v)} onFr={(v) => set("roleFr", v)} />
        </div>
      </Card>

      <Card title="Description">
        <div className="grid gap-5">
          <Bilingual label="Short summary" en={p.summaryEn} fr={p.summaryFr} onEn={(v) => set("summaryEn", v)} onFr={(v) => set("summaryFr", v)} multiline rows={3} hint="Shown under the title." />
          <Bilingual label="Main text" en={p.bodyEn} fr={p.bodyFr} onEn={(v) => set("bodyEn", v)} onFr={(v) => set("bodyFr", v)} multiline rows={10} hint="Separate paragraphs with an empty line. “## Title” starts a section, “- ” a bullet, and {{image 2}} places the 3rd image." />
        </div>
      </Card>

      <Card title="Case study sections">
        <div className="grid gap-5" data-testid="case-editor">
          <p className={`text-[14px] ${p.layout === "case" ? "text-[var(--muted)]" : "text-[var(--warn-text)]"}`}>
            {p.layout === "case" ? t("Shown on the project page in this order, each with its own entry in the side menu. Leave a section empty to hide it.") : t("These sections appear only when the page layout is “Case study” (Basics card).")}
          </p>
          {CASE_KEYS.map(({ k, label, hint }) => (
            <Bilingual key={k} label={label} hint={hint} multiline rows={4}
              en={p.caseStudy.en[k as keyof CaseSections] ?? ""} fr={p.caseStudy.fr[k as keyof CaseSections] ?? ""}
              errorEn={f(`caseStudy.en.${k}`)} errorFr={f(`caseStudy.fr.${k}`)}
              onEn={(v) => set("caseStudy", { ...p.caseStudy, en: { ...p.caseStudy.en, [k]: v } })}
              onFr={(v) => set("caseStudy", { ...p.caseStudy, fr: { ...p.caseStudy.fr, [k]: v } })} />
          ))}
          <div className="grid gap-3 border-t border-[var(--line)] pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium">{t("Results")}</p>
                <p className="text-[13px] text-[var(--muted)]">{t("Only real, measured results. Hidden on the site when empty. Add the source if you can (client report, analytics…).")}</p>
              </div>
              <Button variant="ghost" disabled={p.caseStudy.results.length >= 8} data-testid="add-result"
                onClick={() => set("caseStudy", { ...p.caseStudy, results: [...p.caseStudy.results, { value: "", labelEn: "", labelFr: "", source: "" }] })}>Add a result</Button>
            </div>
            {p.caseStudy.results.map((r, i) => {
              const upd = (patch: Partial<typeof r>) => set("caseStudy", { ...p.caseStudy, results: p.caseStudy.results.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
              const err = (k: string) => f(`caseStudy.results.${i}.${k}`);
              return (
                <div key={i} className="grid gap-2 rounded-lg border border-[var(--line)] p-3 sm:grid-cols-[110px_1fr_1fr] lg:grid-cols-[110px_1fr_1fr_1fr_auto]" data-testid="result-row">
                  <div><Input placeholder="+38 %" value={r.value} aria-label={t("Result")} aria-invalid={!!err("value")} onChange={(e) => upd({ value: e.target.value })} />{err("value") && <p className="mt-1 text-[12px] text-[var(--danger-text)]">{t(err("value")!)}</p>}</div>
                  <div><Input placeholder={t("What it measures (EN)")} lang="en" value={r.labelEn} aria-invalid={!!err("labelEn")} onChange={(e) => upd({ labelEn: e.target.value })} />{err("labelEn") && <p className="mt-1 text-[12px] text-[var(--danger-text)]">{t(err("labelEn")!)}</p>}</div>
                  <Input placeholder="Ce que ça mesure (FR)" lang="fr" value={r.labelFr} onChange={(e) => upd({ labelFr: e.target.value })} />
                  <div><Input placeholder={t("Source (optional)")} value={r.source} aria-invalid={!!err("source")} onChange={(e) => upd({ source: e.target.value })} />{err("source") && <p className="mt-1 text-[12px] text-[var(--danger-text)]">{t(err("source")!)}</p>}</div>
                  <Button variant="ghost" onClick={() => set("caseStudy", { ...p.caseStudy, results: p.caseStudy.results.filter((_, j) => j !== i) })}>{t("Remove")}</Button>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      <Card title={`${t("Images")} (${p.images.length})`} actions={
        <UploadButton folder="projects" multiple label="Add images" onUploaded={(img: Uploaded) => setP((x) => { setDirty(true); return { ...x, images: [...x.images, { ...img, altEn: "", altFr: "" }] }; })} />
      }>
        {f("images") && <p className="text-[14px] text-[var(--danger-text)] mb-4">{t(f("images"))}</p>}
        {p.images.length === 0 ? (
          <p className="text-[var(--muted)]">{t("No images yet. The first image is the cover. Drag to reorder.")}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {p.images.map((img, i) => (
              <li key={img.key} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()}
                onDrop={() => { if (drag !== null) moveImg(drag, i); setDrag(null); }}
                className={`rounded-lg border bg-[var(--bg)] p-2 ${drag === i ? "opacity-50" : ""} ${i === 0 ? "border-[var(--accent)]" : "border-[var(--line)]"}`}>
                <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-[var(--line)] cursor-grab">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt="" className="h-full w-full object-contain" />
                  {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-[var(--accent-strong)] text-[var(--on-accent)] text-[11px] font-semibold px-2 py-0.5">{t("Cover")}</span>}
                </div>
                <div className="grid gap-2 mt-2">
                  <Input placeholder={t("Alt text (EN)")} value={img.altEn} onChange={(e) => set("images", p.images.map((x, j) => (j === i ? { ...x, altEn: e.target.value } : x)))} />
                  <Input placeholder="Texte alternatif (FR)" value={img.altFr} onChange={(e) => set("images", p.images.map((x, j) => (j === i ? { ...x, altFr: e.target.value } : x)))} />
                  <div className="flex gap-1">
                    <Button variant="ghost" className="!h-8 !px-2" aria-label={t("Move earlier")} disabled={i === 0} onClick={() => moveImg(i, i - 1)}>←</Button>
                    <Button variant="ghost" className="!h-8 !px-2" aria-label={t("Move later")} disabled={i === p.images.length - 1} onClick={() => moveImg(i, i + 1)}>→</Button>
                    <Button variant="ghost" className="!h-8 !px-2 ml-auto" onClick={() => set("images", p.images.filter((_, j) => j !== i))}>{t("Remove")}</Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="External links" actions={<Button variant="ghost" onClick={() => set("links", [...p.links, { label: "", url: "" }])}>{t("Add link")}</Button>}>
        {p.links.length === 0 ? <p className="text-[var(--muted)]">{t("Live site, Behance, Dribbble… (optional)")}</p> : (
          <div className="grid gap-3">
            {p.links.map((l, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto] items-start">
                <Input placeholder={t("Label")} value={l.label} onChange={(e) => set("links", p.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <div>
                  <Input placeholder="https://…" value={l.url} aria-invalid={!!f(`links.${i}.url`)} onChange={(e) => set("links", p.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                  {f(`links.${i}.url`) && <p className="text-[13px] text-[var(--danger-text)] mt-1">{t(f(`links.${i}.url`))}</p>}
                </div>
                <Button variant="ghost" onClick={() => set("links", p.links.filter((_, j) => j !== i))}>{t("Remove")}</Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Search & sharing (optional)">
        <div className="grid gap-4" data-testid="project-seo">
          <p className="text-[13px] text-[var(--muted)]">{t("Leave empty to use the project title and summary. Shown in Google results and when the project link is shared.")}</p>
          <Bilingual label="Search title" en={p.seo.titleEn ?? ""} fr={p.seo.titleFr ?? ""} errorEn={f("seo.titleEn")} errorFr={f("seo.titleFr")}
            hint="About 60 characters." onEn={(v) => set("seo", { ...p.seo, titleEn: v })} onFr={(v) => set("seo", { ...p.seo, titleFr: v })} />
          <Bilingual label="Search description" multiline rows={3} en={p.seo.descriptionEn ?? ""} fr={p.seo.descriptionFr ?? ""} errorEn={f("seo.descriptionEn")} errorFr={f("seo.descriptionFr")}
            hint="About 160 characters." onEn={(v) => set("seo", { ...p.seo, descriptionEn: v })} onFr={(v) => set("seo", { ...p.seo, descriptionFr: v })} />
        </div>
      </Card>

      <div className="sticky bottom-0 z-10 -mx-4 md:-mx-8 lg:-mx-10 px-4 md:px-8 lg:px-10 py-4 bg-[var(--bg)]/95 backdrop-blur border-t border-[var(--line)] flex flex-wrap items-center gap-3">
        <span className="text-[13px] text-[var(--muted)] mr-auto">
          {t("Status")}: <strong className="text-[var(--ink)]">{p.status === "published" ? t("Published") : t("Draft")}</strong>{dirty && ` · ${t("unsaved changes")}`}
        </span>
        <Button variant="ghost" disabled={pending} onClick={() => save("draft")}>{p.status === "published" ? t("Unpublish & save") : t("Save draft")}</Button>
        <Button disabled={pending} onClick={() => save("published")}>{pending ? t("Saving…") : p.status === "published" ? t("Save") : t("Save & publish")}</Button>
      </div>
    </div>
  );
}
