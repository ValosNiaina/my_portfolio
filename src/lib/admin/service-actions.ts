"use server";
import { eq, max } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { refreshAdmin, refreshPublicSite } from "@/lib/revalidate";
import { adminAction, userError } from "./action";
import { auditNote, changesBetween } from "@/lib/audit";

const done = () => { refreshPublicSite(); refreshAdmin(); };
const req = (n = 160) => z.string().trim().min(1, "Required.").max(n);
const opt = (n = 2000) => z.string().trim().max(n);
/** Whole amount in its own currency (EUR or Ariary); empty = not set. The two are never converted into each other. */
const money = z.number().int().min(0).max(1_000_000_000).nullable();

export const saveCategory = adminAction(z.object({
  id: z.number().int().nullable(),
  slug: z.string().trim().regex(/^[a-z0-9-]{2,40}$/, "Lowercase letters, numbers and dashes."),
  titleEn: req(), titleFr: req(), summaryEn: opt(), summaryFr: opt(), active: z.boolean(),
  fromPrice: money.optional(), fromPriceMga: money.optional(),
}), async ({ id, ...v }) => {
  const d = db();
  const clash = await d.query.serviceCategories.findFirst({ where: eq(s.serviceCategories.slug, v.slug) });
  if (clash && clash.id !== id) throw userError("Another category already uses this slug.");
  if (id) {
    const before = await d.query.serviceCategories.findFirst({ where: eq(s.serviceCategories.id, id) });
    await d.update(s.serviceCategories).set(v).where(eq(s.serviceCategories.id, id));
    auditNote({ target: v.titleEn, changes: changesBetween(before, v) });
  } else {
    const [{ m }] = await d.select({ m: max(s.serviceCategories.sort) }).from(s.serviceCategories);
    const [row] = await d.insert(s.serviceCategories).values({ ...v, sort: (m ?? 0) + 1 }).returning({ id: s.serviceCategories.id });
    auditNote({ entityId: row.id, target: v.titleEn });
  }
  done();
}, { module: "service_categories", action: (i) => (i.id ? "update" : "create") });

export const deleteCategory = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const [row] = await db().delete(s.serviceCategories).where(eq(s.serviceCategories.id, id)).returning({ t: s.serviceCategories.titleEn });
  auditNote({ target: row?.t });
  done();
}, { module: "service_categories", action: "delete" });

export const saveSubcategory = adminAction(z.object({
  id: z.number().int().nullable(), categoryId: z.number().int(),
  titleEn: req(), titleFr: req(), descriptionEn: opt(400), descriptionFr: opt(400),
  fromPrice: money.optional(), fromPriceMga: money.optional(),
}), async ({ id, ...v }) => {
  const d = db();
  if (id) {
    const before = await d.query.serviceSubcategories.findFirst({ where: eq(s.serviceSubcategories.id, id) });
    await d.update(s.serviceSubcategories).set(v).where(eq(s.serviceSubcategories.id, id));
    auditNote({ target: v.titleEn, changes: changesBetween(before, v) });
  } else {
    const [{ m }] = await d.select({ m: max(s.serviceSubcategories.sort) }).from(s.serviceSubcategories).where(eq(s.serviceSubcategories.categoryId, v.categoryId));
    const [row] = await d.insert(s.serviceSubcategories).values({ ...v, sort: (m ?? 0) + 1 }).returning({ id: s.serviceSubcategories.id });
    auditNote({ entityId: row.id, target: v.titleEn });
  }
  done();
}, { module: "service_subcategories", action: (i) => (i.id ? "update" : "create") });

/** Deleting a subcategory also deletes its services (they would otherwise lose their grouping silently). */
export const deleteSubcategory = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  await db().transaction(async (tx) => {
    const gone = await tx.delete(s.services).where(eq(s.services.subcategoryId, id)).returning({ id: s.services.id });
    const [row] = await tx.delete(s.serviceSubcategories).where(eq(s.serviceSubcategories.id, id)).returning({ t: s.serviceSubcategories.titleEn });
    auditNote({ target: row ? `${row.t}${gone.length ? ` (+${gone.length} services)` : ""}` : undefined });
  });
  done();
}, { module: "service_subcategories", action: "delete" });

const serviceInput = z.object({
  id: z.number().int().nullable(), categoryId: z.number().int(), subcategoryId: z.number().int().nullable(),
  nameEn: req(), nameFr: req(), descriptionEn: opt(600), descriptionFr: opt(600),
  price: money,
  priceMga: money,
  priceMode: z.enum(["fixed", "from", "quote"]),
  deliveryEn: opt(60), deliveryFr: opt(60), active: z.boolean(),
}).refine((v) => v.priceMode === "quote" || v.price != null || v.priceMga != null, { path: ["price"], message: "Enter at least one price, or choose “On quote”." });

export const saveService = adminAction(serviceInput, async ({ id, ...v }) => {
  const d = db();
  if (v.subcategoryId) {
    const sub = await d.query.serviceSubcategories.findFirst({ where: eq(s.serviceSubcategories.id, v.subcategoryId) });
    if (!sub || sub.categoryId !== v.categoryId) throw userError("Subcategory doesn't belong to this category.");
  }
  // both prices are kept as entered, also in "On quote" mode (switching back restores them)
  const values = v;
  if (id) {
    const before = await d.query.services.findFirst({ where: eq(s.services.id, id) });
    await d.update(s.services).set(values).where(eq(s.services.id, id));
    auditNote({ target: v.nameEn, changes: changesBetween(before, values) });
  } else {
    const [{ m }] = await d.select({ m: max(s.services.sort) }).from(s.services).where(eq(s.services.categoryId, v.categoryId));
    const [row] = await d.insert(s.services).values({ ...values, sort: (m ?? 0) + 1 }).returning({ id: s.services.id });
    auditNote({ entityId: row.id, target: v.nameEn });
  }
  done();
}, { module: "services", action: (i) => (i.id ? "update" : "create") });

export const deleteService = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const [row] = await db().delete(s.services).where(eq(s.services.id, id)).returning({ t: s.services.nameEn });
  auditNote({ target: row?.t });
  done();
}, { module: "services", action: "delete" });

/** Persist a new display order for a list of rows of one kind. */
export const reorder = adminAction(z.object({ kind: z.enum(["category", "subcategory", "service"]), ids: z.array(z.number().int()).max(500) }), async ({ kind, ids }) => {
  const table = { category: s.serviceCategories, subcategory: s.serviceSubcategories, service: s.services }[kind];
  await db().transaction(async (tx) => {
    for (const [i, id] of ids.entries()) await tx.update(table).set({ sort: i }).where(eq(table.id, id));
  });
  done();
}, { module: "services", action: (i) => `reorder_${i.kind}` });
