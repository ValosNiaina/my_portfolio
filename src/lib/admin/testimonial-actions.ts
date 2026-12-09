"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { deleteImage } from "@/lib/storage";
import { refreshAdmin, refreshPublicSite } from "@/lib/revalidate";
import { adminAction, userError } from "./action";

const input = z.object({
  id: z.number().int().nullable(),
  name: z.string().trim().min(2, "Required.").max(120),
  role: z.string().trim().max(160),
  textEn: z.string().trim().max(1500),
  textFr: z.string().trim().max(1500),
  photoUrl: z.string().nullable(),
  photoKey: z.string().nullable(),
  published: z.boolean(),
}).refine((t) => t.textEn || t.textFr, { path: ["textEn"], message: "Write the testimonial in at least one language." });

export const saveTestimonial = adminAction(input, async ({ id, ...v }) => {
  const d = db();
  if (id) {
    const old = await d.query.testimonials.findFirst({ where: eq(s.testimonials.id, id) });
    if (!old) throw userError("This testimonial no longer exists.");
    if (old.photoKey && old.photoKey !== v.photoKey) await deleteImage(old.photoKey);
    await d.update(s.testimonials).set(v).where(eq(s.testimonials.id, id));
  } else {
    await d.insert(s.testimonials).values(v);
  }
  refreshPublicSite();
  refreshAdmin();
});

export const setTestimonialPublished = adminAction(z.object({ id: z.number().int(), published: z.boolean() }), async ({ id, published }) => {
  await db().update(s.testimonials).set({ published }).where(eq(s.testimonials.id, id));
  refreshPublicSite();
  refreshAdmin();
});

export const deleteTestimonial = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const [row] = await db().delete(s.testimonials).where(eq(s.testimonials.id, id)).returning();
  await deleteImage(row?.photoKey);
  refreshPublicSite();
  refreshAdmin();
});
