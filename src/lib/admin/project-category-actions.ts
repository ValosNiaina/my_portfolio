"use server";
import { and, asc, count, eq, max, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { refreshAdmin, refreshPublicSite } from "@/lib/revalidate";
import { adminAction, userError } from "./action";
import { auditNote, changesBetween } from "@/lib/audit";
import { CATEGORY_SLUG, ICON_MAX, glyphs } from "@/lib/project-categories-core";

const done = () => { refreshPublicSite(); refreshAdmin(); };
const label = (c: { nameEn: string; nameFr: string }) => c.nameFr || c.nameEn;

const input = z.object({
  id: z.number().int().positive().nullable(),
  nameEn: z.string().trim().min(1, "Required.").max(40, "40 characters maximum."),
  nameFr: z.string().trim().min(1, "Required.").max(40, "40 characters maximum."),
  slug: z.string().trim().min(1, "Required.").max(40, "40 characters maximum.").regex(CATEGORY_SLUG, "Lowercase letters, numbers and dashes only."),
  descriptionEn: z.string().trim().max(300, "300 characters maximum."),
  descriptionFr: z.string().trim().max(300, "300 characters maximum."),
  icon: z.string().trim().max(32)
    .refine((v) => glyphs(v) <= ICON_MAX, `${ICON_MAX} characters maximum (one emoji is enough).`)
    .refine((v) => !/[<>\p{Cc}]/u.test(v), "Use an emoji or a simple symbol."),
  published: z.boolean(),
});

const FIELDS = ["nameEn", "nameFr", "slug", "descriptionEn", "descriptionFr", "icon", "published"];
const isUnique = (e: unknown) => (e as { code?: string; cause?: { code?: string } })?.code === "23505" || (e as { cause?: { code?: string } })?.cause?.code === "23505";

export const saveProjectCategory = adminAction(input, async ({ id, ...v }) => {
  const d = db();
  const clash = await d.query.projectCategories.findFirst({
    where: id ? and(eq(s.projectCategories.slug, v.slug), ne(s.projectCategories.id, id)) : eq(s.projectCategories.slug, v.slug),
  });
  if (clash) throw userError("Another category already uses this slug.");
  try {
    if (id) {
      const [old] = await d.select().from(s.projectCategories).where(eq(s.projectCategories.id, id));
      if (!old) throw userError("This category no longer exists.");
      await d.update(s.projectCategories).set({ ...v, updatedAt: new Date() }).where(eq(s.projectCategories.id, id));
      auditNote({ target: label(v), changes: changesBetween(old, v, FIELDS) });
      done();
      return { id };
    }
    const [{ m }] = await d.select({ m: max(s.projectCategories.sort) }).from(s.projectCategories);
    const [row] = await d.insert(s.projectCategories).values({ ...v, sort: (m ?? -1) + 1 }).returning({ id: s.projectCategories.id });
    auditNote({ entityId: row.id, target: label(v) });
    done();
    return { id: row.id };
  } catch (e) {
    if (isUnique(e)) throw userError("Another category already uses this slug.");
    throw e;
  }
}, { module: "project_categories", action: (i) => (i.id ? "update" : "create") });

export const setProjectCategoryPublished = adminAction(z.object({ id: z.number().int().positive(), published: z.boolean() }), async ({ id, published }) => {
  const [c] = await db().update(s.projectCategories).set({ published, updatedAt: new Date() }).where(eq(s.projectCategories.id, id)).returning();
  if (!c) throw userError("This category no longer exists.");
  auditNote({ target: label(c) });
  done();
}, { module: "project_categories", action: (i) => (i.published ? "publish" : "unpublish") });

export const reorderProjectCategories = adminAction(z.object({ ids: z.array(z.number().int().positive()).max(500) }), async ({ ids }) => {
  const d = db();
  const existing = (await d.select({ id: s.projectCategories.id }).from(s.projectCategories).orderBy(asc(s.projectCategories.sort), asc(s.projectCategories.id))).map((r) => r.id);
  // ids missing from the request keep their relative order, after the ones given
  const order = [...ids.filter((x, i) => existing.includes(x) && ids.indexOf(x) === i), ...existing.filter((x) => !ids.includes(x))];
  await d.transaction(async (tx) => {
    for (const [i, id] of order.entries()) await tx.update(s.projectCategories).set({ sort: i }).where(eq(s.projectCategories.id, id));
  });
  done();
}, { module: "project_categories", action: "reorder" });

/**
 * Deletes a category. Projects and their images are never deleted: when projects still use it, they are
 * either moved to another category (moveTo) or, with leaveEmpty, kept without a category (they stay
 * published and appear under "All").
 */
export const deleteProjectCategory = adminAction(z.object({
  id: z.number().int().positive(),
  moveTo: z.number().int().positive().nullable(),
  leaveEmpty: z.boolean(),
}), async ({ id, moveTo, leaveEmpty }) => {
  const d = db();
  return d.transaction(async (tx) => {
    const [c] = await tx.select().from(s.projectCategories).where(eq(s.projectCategories.id, id)).for("update");
    if (!c) throw userError("This category no longer exists.");
    const [{ n }] = await tx.select({ n: count() }).from(s.projects).where(eq(s.projects.projectCategoryId, id));
    let moved = 0;
    if (n > 0) {
      if (moveTo) {
        if (moveTo === id) throw userError("Choose a different category.");
        const [target] = await tx.select().from(s.projectCategories).where(eq(s.projectCategories.id, moveTo));
        if (!target) throw userError("The category to move the projects to no longer exists.");
        moved = (await tx.update(s.projects).set({ projectCategoryId: moveTo, updatedAt: new Date() })
          .where(eq(s.projects.projectCategoryId, id)).returning({ id: s.projects.id })).length;
        auditNote({ target: label(c), changes: [{ field: "projectCategoryId", from: `${moved} × ${label(c)}`, to: label(target) }] });
      } else if (!leaveEmpty) {
        throw userError("Projects still use this category. Move them to another category, or confirm to leave them without a category.");
      } else auditNote({ target: label(c) });
    } else auditNote({ target: label(c) });
    await tx.delete(s.projectCategories).where(eq(s.projectCategories.id, id));
    done();
    return { moved, unassigned: moveTo ? 0 : n };
  });
}, { module: "project_categories", action: (i) => (i.moveTo ? "delete_reassign" : "delete") });
