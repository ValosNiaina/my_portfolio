"use server";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { deleteImage } from "@/lib/storage";
import { refreshAdmin, refreshPublicSite } from "@/lib/revalidate";
import { adminAction, userError } from "./action";
import { auditNote, changesBetween } from "@/lib/audit";
import { LAYOUTS } from "@/content/samples";

const url = z.string().trim().url("Enter a full URL starting with https://").refine((u) => /^https?:\/\//.test(u), "Use an http(s) link.");

const sectionText = z.string().trim().max(8000).optional();
const caseSections = z.object({ objectives: sectionText, challenges: sectionText, process: sectionText, solution: sectionText });

const projectInput = z.object({
  id: z.number().int().nullable(),
  slug: z.string().trim().min(2, "Required.").max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes only."),
  status: z.enum(["draft", "published"]),
  projectCategoryId: z.number().int().positive().nullable(),
  layout: z.enum(LAYOUTS),
  titleEn: z.string().trim().min(1, "Required.").max(160),
  titleFr: z.string().trim().max(160),
  summaryEn: z.string().trim().max(600), summaryFr: z.string().trim().max(600),
  bodyEn: z.string().trim().max(20000), bodyFr: z.string().trim().max(20000),
  roleEn: z.string().trim().max(200), roleFr: z.string().trim().max(200),
  client: z.string().trim().max(160),
  projectDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date.").or(z.literal("")),
  tools: z.array(z.string().trim().min(1).max(60)).max(30),
  links: z.array(z.object({ label: z.string().trim().max(80), url })).max(10),
  caseStudy: z.object({
    en: caseSections, fr: caseSections,
    results: z.array(z.object({
      value: z.string().trim().min(1, "Enter the number or result.").max(24, "24 characters maximum."),
      labelEn: z.string().trim().max(120), labelFr: z.string().trim().max(120),
      source: z.string().trim().max(300).refine((v) => !/^[a-z]+:/i.test(v) || /^https?:\/\//i.test(v), "Use an http(s) link or plain text."),
    }).refine((r) => r.labelEn || r.labelFr, { path: ["labelEn"], message: "Say what this number measures." })).max(8),
  }).default({ en: {}, fr: {}, results: [] }),
  seo: z.object({
    titleEn: z.string().trim().max(70, "Keep the title under 70 characters.").optional(),
    titleFr: z.string().trim().max(70, "Keep the title under 70 characters.").optional(),
    descriptionEn: z.string().trim().max(200, "Keep the description under 200 characters.").optional(),
    descriptionFr: z.string().trim().max(200, "Keep the description under 200 characters.").optional(),
  }).default({}),
  images: z.array(z.object({
    url: z.string().min(1), key: z.string().min(1), width: z.number().int().nullable(), height: z.number().int().nullable(),
    altEn: z.string().trim().max(200), altFr: z.string().trim().max(200),
  })).max(40),
}).refine((p) => p.status === "draft" || p.images.length > 0, { path: ["images"], message: "Add at least one image before publishing." })
  .refine((p) => p.status === "draft" || p.projectCategoryId !== null, { path: ["projectCategoryId"], message: "Choose a category before publishing." });

export const saveProject = adminAction(projectInput, async (p) => {
  const d = db();
  const clash = await d.query.projects.findFirst({ where: p.id ? and(eq(s.projects.slug, p.slug), ne(s.projects.id, p.id)) : eq(s.projects.slug, p.slug) });
  if (clash) throw userError("Another project already uses this URL slug.");
  if (p.projectCategoryId) {
    const [c] = await d.select({ id: s.projectCategories.id }).from(s.projectCategories).where(eq(s.projectCategories.id, p.projectCategoryId));
    if (!c) throw userError("This category no longer exists. Choose another one.");
  }

  const values = {
    slug: p.slug, status: p.status, projectCategoryId: p.projectCategoryId, layout: p.layout, titleEn: p.titleEn, titleFr: p.titleFr,
    summaryEn: p.summaryEn, summaryFr: p.summaryFr, bodyEn: p.bodyEn, bodyFr: p.bodyFr, roleEn: p.roleEn, roleFr: p.roleFr,
    client: p.client, projectDate: p.projectDate || null, tools: p.tools, links: p.links, caseStudy: p.caseStudy, seo: Object.fromEntries(Object.entries(p.seo).filter(([, v]) => v)), updatedAt: new Date(),
  };
  let id = p.id;
  const before = id ? await d.query.projects.findFirst({ where: eq(s.projects.id, id) }) : null;
  const removed: string[] = [];
  let imagesBefore = 0;
  await d.transaction(async (tx) => {
    if (id) {
      const old = await tx.select().from(s.projectImages).where(eq(s.projectImages.projectId, id));
      imagesBefore = old.length;
      removed.push(...old.filter((o) => !p.images.some((i) => i.key === o.key)).map((o) => o.key));
      await tx.update(s.projects).set(values).where(eq(s.projects.id, id));
      await tx.delete(s.projectImages).where(eq(s.projectImages.projectId, id));
    } else {
      const [row] = await tx.insert(s.projects).values(values).returning({ id: s.projects.id });
      id = row.id;
    }
    if (p.images.length)
      await tx.insert(s.projectImages).values(p.images.map((img, i) => ({ ...img, projectId: id!, sort: i })));
  });
  await Promise.all(removed.map(deleteImage));
  auditNote({
    entityId: id, target: p.titleEn,
    changes: before ? [
      ...changesBetween(before, values, ["titleEn", "titleFr", "slug", "status", "client", "projectDate", "layout", "projectCategoryId", "summaryEn", "summaryFr", "seo", "roleEn", "roleFr", "bodyEn", "bodyFr", "tools", "links", "caseStudy"]),
      ...(imagesBefore !== p.images.length || removed.length ? [{ field: "images", from: imagesBefore, to: p.images.length }] : []),
    ] : null,
  });
  refreshPublicSite();
  refreshAdmin();
  return { id };
}, { module: "projects", action: (p) => (p.id ? "update" : "create") });

export const setProjectStatus = adminAction(z.object({ id: z.number().int(), status: z.enum(["draft", "published"]) }), async ({ id, status }) => {
  if (status === "published") {
    const img = await db().query.projectImages.findFirst({ where: eq(s.projectImages.projectId, id) });
    if (!img) throw userError("Add at least one image before publishing.");
  }
  const [row] = await db().update(s.projects).set({ status, updatedAt: new Date() }).where(eq(s.projects.id, id)).returning({ title: s.projects.titleEn });
  auditNote({ target: row?.title });
  refreshPublicSite();
  refreshAdmin();
}, { module: "projects", action: (i) => (i.status === "published" ? "publish" : "unpublish") });

export const deleteProject = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const imgs = await db().select().from(s.projectImages).where(eq(s.projectImages.projectId, id));
  const [row] = await db().delete(s.projects).where(eq(s.projects.id, id)).returning({ title: s.projects.titleEn });
  auditNote({ target: row?.title });
  await Promise.all(imgs.map((i) => deleteImage(i.key)));
  refreshPublicSite();
  refreshAdmin();
}, { module: "projects", action: "delete" });

export const moveProject = adminAction(z.object({ ids: z.array(z.number().int()).max(500) }), async ({ ids }) => {
  await db().transaction(async (tx) => {
    for (const [i, id] of ids.entries()) await tx.update(s.projects).set({ sort: i }).where(eq(s.projects.id, id));
  });
  refreshPublicSite();
}, { module: "projects", action: "reorder" });

/** Removes every example project shipped with the site (their images stay in public/samples). */
export const deleteSampleProjects = adminAction(z.object({}), async () => {
  const gone = await db().delete(s.projects).where(eq(s.projects.isSample, true)).returning({ id: s.projects.id });
  auditNote({ target: `${gone.length} example projects` });
  await db().insert(s.settings).values({ key: "samples", value: { seeded: true } }).onConflictDoNothing();
  refreshPublicSite();
  refreshAdmin();
}, { module: "projects", action: "delete_examples" });
