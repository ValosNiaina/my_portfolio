"use server";
import { asc, eq, max } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { deleteImage } from "@/lib/storage";
import { refreshAdmin, refreshPublicSite } from "@/lib/revalidate";
import { adminAction, userError } from "./action";
import { auditNote, changesBetween } from "@/lib/audit";

const done = () => { refreshPublicSite(); refreshAdmin(); };

const optHttps = z.string().trim().max(300)
  .refine((v) => v === "" || /^https:\/\/[^\s/]+\.[^\s]+$/.test(v), "Enter the full https:// address of the company website, or leave empty.");

const input = z.object({
  id: z.number().int().nullable(),
  name: z.string().trim().min(1, "Required.").max(80),
  url: optHttps,
  descriptionEn: z.string().trim().max(240),
  descriptionFr: z.string().trim().max(240),
  altText: z.string().trim().max(160),
  since: z.string().trim().refine((v) => v === "" || /^(19|20)\d{2}(-(0[1-9]|1[0-2]))?$/.test(v), "Use YYYY or YYYY-MM, or leave empty."),
  logoUrl: z.string().max(600).nullable(),
  logoKey: z.string().max(300).refine((k) => k.startsWith("brands/") && !k.includes(".."), "Upload the logo again.").nullable(),
  logoWidth: z.number().int().positive().nullable(),
  logoHeight: z.number().int().positive().nullable(),
  invertDark: z.boolean(),
  permission: z.boolean(),
  published: z.boolean(),
})
  .refine((b) => !b.published || b.logoUrl, { path: ["logo"], message: "Add a logo before publishing." })
  .refine((b) => !b.published || b.permission, { path: ["permission"], message: "Confirm that you worked with this company or have permission to show its logo." });

export const saveBrand = adminAction(input, async ({ id, ...v }) => {
  const d = db();
  if (id) {
    const [old] = await d.select().from(s.brands).where(eq(s.brands.id, id));
    if (!old) throw userError("This brand no longer exists.");
    if (old.logoKey && old.logoKey !== v.logoKey) await deleteImage(old.logoKey);
    await d.update(s.brands).set(v).where(eq(s.brands.id, id));
    auditNote({ target: v.name, changes: changesBetween(old, v, ["name", "website", "logoUrl", "invertDark", "permission", "published", "descriptionEn", "descriptionFr", "since"]) });
    done();
    return id;
  }
  const [{ m }] = await d.select({ m: max(s.brands.sort) }).from(s.brands);
  const [row] = await d.insert(s.brands).values({ ...v, sort: (m ?? -1) + 1 }).returning({ id: s.brands.id });
  auditNote({ entityId: row.id, target: v.name });
  done();
  return row.id;
}, { module: "brands", action: (i) => (i.id ? "update" : "create") });

export const setBrandPublished = adminAction(z.object({ id: z.number().int(), published: z.boolean() }), async ({ id, published }) => {
  const d = db();
  const [b] = await d.select().from(s.brands).where(eq(s.brands.id, id));
  if (!b) throw userError("This brand no longer exists.");
  if (published && !b.logoUrl) throw userError("Add a logo before publishing.");
  if (published && !b.permission) throw userError("Open the brand and confirm that you worked with this company or have permission to show its logo.");
  await d.update(s.brands).set({ published }).where(eq(s.brands.id, id));
  auditNote({ target: b.name });
  done();
}, { module: "brands", action: (i) => (i.published ? "publish" : "unpublish") });

export const deleteBrand = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const [row] = await db().delete(s.brands).where(eq(s.brands.id, id)).returning();
  await deleteImage(row?.logoKey);
  auditNote({ target: row?.name });
  done();
}, { module: "brands", action: "delete" });

export const reorderBrands = adminAction(z.object({ ids: z.array(z.number().int()).max(500) }), async ({ ids }) => {
  const d = db();
  const existing = new Set((await d.select({ id: s.brands.id }).from(s.brands).orderBy(asc(s.brands.sort))).map((r) => r.id));
  await d.transaction(async (tx) => {
    for (const [i, id] of ids.entries()) if (existing.has(id)) await tx.update(s.brands).set({ sort: i }).where(eq(s.brands.id, id));
  });
  done();
}, { module: "brands", action: "reorder" });

export const saveBrandsDisplay = adminAction(z.object({
  direction: z.enum(["left", "right"]),
  speed: z.number().int().min(10, "Between 10 and 200.").max(200, "Between 10 and 200."),
  pauseOnHover: z.boolean(),
  marqueeOnMobile: z.boolean(),
}), async (v) => {
  const old = await db().query.settings.findFirst({ where: eq(s.settings.key, "brands") });
  await db().insert(s.settings).values({ key: "brands", value: v, updatedAt: new Date() })
    .onConflictDoUpdate({ target: s.settings.key, set: { value: v, updatedAt: new Date() } });
  auditNote({ target: "Trusted brands display", changes: changesBetween((old?.value ?? {}) as Record<string, unknown>, v) });
  done();
}, { module: "settings", action: "update" });
