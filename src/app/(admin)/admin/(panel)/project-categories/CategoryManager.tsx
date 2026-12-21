"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  deleteProjectCategory, reorderProjectCategories, saveProjectCategory, setProjectCategoryPublished,
} from "@/lib/admin/project-category-actions";
import { CATEGORY_SLUG, ICON_MAX, glyphs, slugifyCategory, typingSlug } from "@/lib/project-categories-core";
import { Badge, Bilingual, Button, Card, Empty, Field, Input, Select, Toggle, useAction, useLang, useT } from "@/components/admin/ui";

export type CategoryItem = {
  id: number; slug: string; nameEn: string; nameFr: string; descriptionEn: string; descriptionFr: string;
  icon: string; published: boolean; sort: number; createdAt: string;
  /** all projects using it / published ones / images of the published ones */
  projects: number; publishedProjects: number; images: number;
};
type Draft = Omit<CategoryItem, "id" | "sort" | "createdAt" | "projects" | "publishedProjects" | "images"> & { id: number | null };
type Sort = "order" | "name" | "projects" | "status" | "newest";

const blank: Draft = { id: null, slug: "", nameEn: "", nameFr: "", descriptionEn: "", descriptionFr: "", icon: "", published: true };

/** Same checks as the server, shown while typing. */
function check(d: Draft, items: CategoryItem[]) {
  const e: Record<string, string> = {};
  if (!d.nameFr.trim()) e.nameFr = "Required.";
  if (!d.nameEn.trim()) e.nameEn = "Required.";
  if (d.nameFr.trim().length > 40) e.nameFr = "40 characters maximum.";
  if (d.nameEn.trim().length > 40) e.nameEn = "40 characters maximum.";
  if (!d.slug) e.slug = "Required.";
  else if (!CATEGORY_SLUG.test(d.slug)) e.slug = "Lowercase letters, numbers and dashes only.";
  else if (items.some((x) => x.slug === d.slug && x.id !== d.id)) e.slug = "Another category already uses this slug.";
  if (glyphs(d.icon.trim()) > ICON_MAX) e.icon = `${ICON_MAX} characters maximum (one emoji is enough).`;
  if (d.descriptionEn.length > 300) e.descriptionEn = "300 characters maximum.";
  if (d.descriptionFr.length > 300) e.descriptionFr = "300 characters maximum.";
  return e;
}

export function CategoryManager({ items, withoutCategory, totalImages }: { items: CategoryItem[]; withoutCategory: number; totalImages: number }) {
  const t = useT();
  const lang = useLang();
  const { run, pending, fields } = useAction();
  const [edit, setEdit] = useState<Draft | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("order");
  const [removing, setRemoving] = useState<CategoryItem | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const editKey = edit ? edit.id ?? "new" : null;
  // below the table on narrower screens: bring the form into view when it opens
  useEffect(() => { if (editKey !== null) editorRef.current?.closest("section, div")?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [editKey]);

  const name = (c: { nameEn: string; nameFr: string }) => (lang === "fr" ? c.nameFr || c.nameEn : c.nameEn || c.nameFr);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = items.filter((c) => !needle || [c.nameEn, c.nameFr, c.slug].some((v) => v.toLowerCase().includes(needle)));
    const by: Record<Sort, (a: CategoryItem, b: CategoryItem) => number> = {
      order: () => 0,
      name: (a, b) => name(a).localeCompare(name(b), lang),
      projects: (a, b) => b.projects - a.projects,
      status: (a, b) => Number(b.published) - Number(a.published),
      newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    };
    return [...list].sort(by[sort]);
  }, [items, q, sort, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const canReorder = sort === "order" && !q.trim();

  const saveOrder = (ids: number[]) => run(() => reorderProjectCategories({ ids }), "Order saved.");
  const move = (i: number, d: number) => {
    const ids = items.map((c) => c.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    saveOrder(ids);
  };
  const drop = (target: number) => {
    if (dragId === null || dragId === target) return setDragId(null);
    const ids = items.map((c) => c.id).filter((x) => x !== dragId);
    ids.splice(ids.indexOf(target), 0, dragId);
    setDragId(null);
    saveOrder(ids);
  };

  const errors = edit ? check(edit, items) : {};
  const err = (k: string) => fields[k] ?? (edit && (k !== "slug" || slugTouched || edit.slug) ? errors[k] : undefined);
  const open = (d: Draft) => { setEdit(d); setSlugTouched(!!d.id); };
  const publishedCount = items.filter((c) => c.published).length;

  return (
    <div className="grid gap-6 2xl:grid-cols-[1fr_460px] items-start">
      <div className="grid gap-3 min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => open({ ...blank })} data-testid="cat-add">{t("Add a category")}</Button>
          <span className="text-[13px] text-[var(--muted)]" data-testid="cat-summary">
            {t("{n} published of {total}", { n: publishedCount, total: items.length })} · {t("{n} images under “All”", { n: totalImages })}
          </span>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Search" className="flex-1 min-w-[200px]">
            <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Name or slug")} data-testid="cat-search" />
          </Field>
          <Field label="Sort by" className="w-[220px]">
            <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} data-testid="cat-sort">
              <option value="order">{t("Display order")}</option>
              <option value="name">{t("Name")}</option>
              <option value="projects">{t("Number of projects")}</option>
              <option value="status">{t("Status")}</option>
              <option value="newest">{t("Newest first")}</option>
            </Select>
          </Field>
        </div>
        {withoutCategory > 0 && (
          <p className="text-[13px] rounded-lg border border-[var(--warn)] px-3 py-2" data-testid="cat-orphans">
            {t(withoutCategory === 1 ? "1 published project has no category: it appears only under “All”." : "{n} published projects have no category: they appear only under “All”.", { n: withoutCategory })}
          </p>
        )}

        {items.length === 0 ? (
          <Empty text="No categories yet. Add one: it becomes a filter on the Work page as soon as it is published." />
        ) : shown.length === 0 ? (
          <Empty text="No category matches this search." />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
            <table className="w-full text-[14px]" data-testid="cat-table">
              <thead className="bg-[var(--bg-3)] text-left text-[12px] uppercase tracking-[0.06em] text-[var(--muted)]">
                <tr>
                  <th className="px-3 py-2.5 w-[70px]">{t("Order")}</th>
                  <th className="px-3 py-2.5">{t("Name (FR / EN)")}</th>
                  <th className="px-3 py-2.5">{t("Projects")}</th>
                  <th className="px-3 py-2.5">{t("Status")}</th>
                  <th className="px-3 py-2.5 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => {
                  const i = items.indexOf(c);
                  return (
                    <tr key={c.id} data-testid="cat-row" data-slug={c.slug}
                      draggable={canReorder && !pending} onDragStart={() => setDragId(c.id)} onDragEnd={() => setDragId(null)}
                      onDragOver={(e) => { if (canReorder && dragId !== null) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); drop(c.id); }}
                      className={`border-t border-[var(--line)] align-top ${dragId === c.id ? "opacity-40" : ""} ${edit?.id === c.id ? "bg-[var(--soft)]/40" : ""}`}>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1">
                          {canReorder ? (
                            <>
                              <span aria-hidden className="cursor-grab text-[var(--muted)] select-none" title={t("Drag to reorder")}>⋮⋮</span>
                              <span className="inline-flex flex-col leading-none">
                                <button type="button" aria-label={t("Move up")} disabled={i === 0 || pending} onClick={() => move(i, -1)} className="px-1 disabled:opacity-25">▲</button>
                                <button type="button" aria-label={t("Move down")} disabled={i === items.length - 1 || pending} onClick={() => move(i, 1)} className="px-1 disabled:opacity-25">▼</button>
                              </span>
                            </>
                          ) : <span className="tabular-nums text-[var(--muted)]">{i + 1}</span>}
                        </div>
                      </td>
                      <td className="px-3 py-3 min-w-[200px]">
                        <p className="font-medium">{c.icon && <span aria-hidden className="mr-1.5">{c.icon}</span>}{c.nameFr} <span className="text-[var(--muted)] font-normal">/ {c.nameEn}</span></p>
                        <p className="text-[12px] text-[var(--muted)] font-mono mt-0.5">{c.slug}</p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap" data-testid="cat-count">
                        <p>{t(c.projects === 1 ? "{n} project" : "{n} projects", { n: c.projects })}</p>
                        <p className="text-[12px] text-[var(--muted)]">{t("{n} published · {m} images", { n: c.publishedProjects, m: c.images })}</p>
                      </td>
                      <td className="px-3 py-3"><Badge tone={c.published ? "ok" : "muted"}>{c.published ? "Published" : "Hidden"}</Badge></td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-1.5 whitespace-nowrap">
                          <Button variant="ghost" className="!h-8 !px-3" onClick={() => open({ ...c })} data-testid="cat-edit">Edit</Button>
                          <Button variant="ghost" className="!h-8 !px-3" disabled={pending} data-testid="cat-toggle"
                            onClick={() => run(() => setProjectCategoryPublished({ id: c.id, published: !c.published }), c.published ? "Filter hidden on the website." : "Filter published.")}>
                            {c.published ? "Deactivate" : "Activate"}
                          </Button>
                          <Button variant="danger" className="!h-8 !px-3" disabled={pending} onClick={() => setRemoving(c)} data-testid="cat-delete">Delete</Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!canReorder && items.length > 1 && <p className="text-[12px] text-[var(--muted)]">{t("Sort by display order, without a search, to change the order.")}</p>}
      </div>

      {edit && (
        <Card title={edit.id ? "Edit category" : "New category"} className="2xl:sticky 2xl:top-6">
          <div className="grid gap-4 scroll-mt-24" data-testid="cat-editor" ref={editorRef}>
            <Bilingual label="Name" en={edit.nameEn} fr={edit.nameFr} errorEn={err("nameEn")} errorFr={err("nameFr")}
              onEn={(v) => setEdit({ ...edit, nameEn: v })}
              onFr={(v) => setEdit({ ...edit, nameFr: v, slug: slugTouched ? edit.slug : slugifyCategory(v) })} />
            <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
              <Field label="Slug" hint="Unique. Lowercase letters, numbers and dashes." error={err("slug")}>
                <Input value={edit.slug} data-testid="cat-slug" aria-invalid={!!err("slug")}
                  onChange={(e) => { setSlugTouched(true); setEdit({ ...edit, slug: typingSlug(e.target.value) }); }}
                  onBlur={() => setEdit({ ...edit, slug: slugifyCategory(edit.slug) })} />
              </Field>
              <Field label="Icon (optional)" hint="One emoji." error={err("icon")}>
                <Input value={edit.icon} maxLength={32} data-testid="cat-icon" aria-invalid={!!err("icon")} onChange={(e) => setEdit({ ...edit, icon: e.target.value })} />
              </Field>
            </div>
            <Bilingual label="Description (optional)" multiline rows={3} en={edit.descriptionEn} fr={edit.descriptionFr}
              errorEn={err("descriptionEn")} errorFr={err("descriptionFr")}
              hint="Shown under the filters when a visitor selects this category."
              onEn={(v) => setEdit({ ...edit, descriptionEn: v })} onFr={(v) => setEdit({ ...edit, descriptionFr: v })} />
            <Toggle checked={edit.published} onChange={(v) => setEdit({ ...edit, published: v })} label="Published (filter visible on the website)" />
            <Preview draft={edit} items={items} />
            <div className="flex gap-2">
              <Button disabled={pending || Object.keys(errors).length > 0} data-testid="cat-save"
                onClick={() => run(() => saveProjectCategory({ ...edit, icon: edit.icon.trim() }), "Category saved.", () => setEdit(null))}>
                {pending ? "Saving…" : "Save"}
              </Button>
              <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
            </div>
          </div>
        </Card>
      )}

      {removing && <DeleteDialog c={removing} items={items} onClose={() => setRemoving(null)} onDone={() => { if (edit?.id === removing.id) setEdit(null); setRemoving(null); }} />}
    </div>
  );
}

/** The public Work filters as they will look, with this category in place. */
function Preview({ draft, items }: { draft: Draft; items: CategoryItem[] }) {
  const t = useT();
  const [lang, setLang] = useState<"fr" | "en">("fr");
  const list = draft.id ? items.map((c) => (c.id === draft.id ? { ...c, ...draft, id: c.id } : c)) : [...items, { ...draft, id: -1, projects: 0, publishedProjects: 0, images: 0 } as CategoryItem];
  const chips = list.filter((c) => c.published);
  const me = draft.id ?? -1;
  const label = (c: { nameEn: string; nameFr: string }) => (lang === "fr" ? c.nameFr || c.nameEn : c.nameEn || c.nameFr) || "…";
  const desc = lang === "fr" ? draft.descriptionFr || draft.descriptionEn : draft.descriptionEn || draft.descriptionFr;
  const total = items.reduce((a, c) => a + c.images, 0);
  return (
    <div className="grid gap-2" data-testid="cat-preview">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-medium">{t("Preview on the Work page")}</p>
        <div className="flex gap-1 text-[12px]">
          {(["fr", "en"] as const).map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}
              className={`px-2 py-0.5 rounded-md ${lang === l ? "bg-[var(--soft)] text-[var(--soft-ink)]" : "text-[var(--muted)]"}`}>{l.toUpperCase()}</button>
          ))}
        </div>
      </div>
      <div className="rounded-xl bg-[#0d0d0c] text-[#f2f0e9] p-3 overflow-x-auto">
        <ul className="flex items-center gap-1 whitespace-nowrap">
          <li className="rounded-full px-3 py-1.5 text-[13px] text-[#9a9890]">{lang === "fr" ? "Tous" : "All"}<sup className="ml-0.5 text-[9px] opacity-70">{total}</sup></li>
          {chips.map((c) => (
            <li key={c.id} className={`rounded-full px-3 py-1.5 text-[13px] ${c.id === me ? "bg-[#f2f0e9] text-[#0d0d0c]" : "text-[#9a9890]"}`}>
              {c.icon && <span aria-hidden className="mr-1">{c.icon}</span>}{label(c)}<sup className="ml-0.5 text-[9px] opacity-70">{c.images}</sup>
            </li>
          ))}
        </ul>
        {draft.published && desc && <p className="mt-2 px-3 text-[12px] text-[#9a9890]">{desc}</p>}
      </div>
      {!draft.published && <p className="text-[12px] text-[var(--muted)]">{t("Hidden: this filter will not appear. Its projects stay published and appear under “All”.")}</p>}
      {draft.published && (draft.id ? items.find((c) => c.id === draft.id)?.images ?? 0 : 0) === 0 && (
        <p className="text-[12px] text-[var(--muted)]">{t("No published project in this category yet: visitors who select it see an empty list.")}</p>
      )}
    </div>
  );
}

function DeleteDialog({ c, items, onClose, onDone }: { c: CategoryItem; items: CategoryItem[]; onClose: () => void; onDone: () => void }) {
  const t = useT();
  const { run, pending } = useAction();
  const others = items.filter((x) => x.id !== c.id);
  const [mode, setMode] = useState<"move" | "leave">(others.length ? "move" : "leave");
  const [moveTo, setMoveTo] = useState<number | null>(others[0]?.id ?? null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const used = c.projects > 0;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-3 sm:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="cat-del-title" data-testid="cat-delete-dialog" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[520px] rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] p-5 sm:p-6 shadow-[var(--shadow-lg)] grid gap-4">
        <h2 id="cat-del-title" className="text-[18px] font-semibold">{t("Delete “{name}”?", { name: c.nameFr || c.nameEn })}</h2>
        {used ? (
          <>
            <p className="text-[14px]">{t(c.projects === 1 ? "1 project uses this category. Projects and their images are never deleted: choose what happens to it." : "{n} projects use this category. Projects and their images are never deleted: choose what happens to them.", { n: c.projects })}</p>
            {others.length > 0 && (
              <label className="flex items-start gap-2 text-[14px]">
                <input type="radio" name="cat-del" checked={mode === "move"} onChange={() => setMode("move")} className="mt-1" />
                <span className="grid gap-2 flex-1">
                  {t("Move them to another category")}
                  <Select value={moveTo ?? ""} disabled={mode !== "move"} onChange={(e) => setMoveTo(Number(e.target.value))} data-testid="cat-move-to">
                    {others.map((o) => <option key={o.id} value={o.id}>{o.nameFr || o.nameEn}{o.published ? "" : ` (${t("hidden")})`}</option>)}
                  </Select>
                </span>
              </label>
            )}
            <label className="flex items-start gap-2 text-[14px]">
              <input type="radio" name="cat-del" checked={mode === "leave"} onChange={() => setMode("leave")} className="mt-1" data-testid="cat-leave" />
              <span>{t("Leave them without a category (they stay published and appear only under “All”)")}</span>
            </label>
          </>
        ) : <p className="text-[14px]">{t("No project uses this category. Its filter disappears from the website.")}</p>}
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose} autoFocus>Cancel</Button>
          <Button variant="danger" disabled={pending || (used && mode === "move" && !moveTo)} data-testid="cat-delete-confirm"
            onClick={() => run(() => deleteProjectCategory({ id: c.id, moveTo: used && mode === "move" ? moveTo : null, leaveEmpty: !used || mode === "leave" }), "Category deleted.", onDone)}>
            {used && mode === "move" ? "Move and delete" : "Delete"}
          </Button>
        </div>
      </div>
    </div>
  );
}
