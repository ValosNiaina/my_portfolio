"use server";
import { asc, eq, max } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { refreshAdmin, refreshPublicSite } from "@/lib/revalidate";
import { adminAction, userError } from "./action";
import { auditNote, changesBetween } from "@/lib/audit";

const done = () => { refreshPublicSite(); refreshAdmin(); };
const label = (q: { questionEn: string; questionFr: string }) => (q.questionFr || q.questionEn).slice(0, 120);
/** A language counts only when both its question and its answer are written. */
const complete = (q: { questionEn: string; questionFr: string; answerEn: string; answerFr: string }) =>
  (q.questionEn && q.answerEn) || (q.questionFr && q.answerFr);

const input = z.object({
  id: z.number().int().nullable(),
  questionEn: z.string().trim().max(240),
  questionFr: z.string().trim().max(240),
  answerEn: z.string().trim().max(3000),
  answerFr: z.string().trim().max(3000),
  categoryEn: z.string().trim().max(60),
  categoryFr: z.string().trim().max(60),
  onHome: z.boolean(),
  published: z.boolean(),
})
  .superRefine((q, ctx) => {
    const pair = (qk: "questionEn" | "questionFr", ak: "answerEn" | "answerFr") => {
      if (q[qk] && !q[ak]) ctx.addIssue({ code: "custom", path: [ak], message: "Write the answer." });
      if (!q[qk] && q[ak]) ctx.addIssue({ code: "custom", path: [qk], message: "Write the question for this answer." });
    };
    pair("questionEn", "answerEn");
    pair("questionFr", "answerFr");
    if (!q.questionEn && !q.questionFr && !q.answerEn && !q.answerFr)
      ctx.addIssue({ code: "custom", path: ["questionEn"], message: "Write the question and its answer in at least one language." });
  });

const FIELDS = ["questionEn", "questionFr", "answerEn", "answerFr", "categoryEn", "categoryFr", "onHome", "published"];

export const saveFaq = adminAction(input, async ({ id, ...v }) => {
  const d = db();
  if (id) {
    const [old] = await d.select().from(s.faqs).where(eq(s.faqs.id, id));
    if (!old) throw userError("This question no longer exists.");
    await d.update(s.faqs).set({ ...v, updatedAt: new Date() }).where(eq(s.faqs.id, id));
    auditNote({ target: label(v), changes: changesBetween(old, v, FIELDS) });
    done();
    return id;
  }
  const [{ m }] = await d.select({ m: max(s.faqs.sort) }).from(s.faqs);
  const [row] = await d.insert(s.faqs).values({ ...v, sort: (m ?? -1) + 1 }).returning({ id: s.faqs.id });
  auditNote({ entityId: row.id, target: label(v) });
  done();
  return row.id;
}, { module: "faq", action: (i) => (i.id ? "update" : "create") });

export const setFaqPublished = adminAction(z.object({ id: z.number().int(), published: z.boolean() }), async ({ id, published }) => {
  const d = db();
  const [q] = await d.select().from(s.faqs).where(eq(s.faqs.id, id));
  if (!q) throw userError("This question no longer exists.");
  if (published && !complete(q)) throw userError("Write the question and its answer in the same language.");
  await d.update(s.faqs).set({ published }).where(eq(s.faqs.id, id));
  auditNote({ target: label(q) });
  done();
}, { module: "faq", action: (i) => (i.published ? "publish" : "unpublish") });

export const deleteFaq = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const [row] = await db().delete(s.faqs).where(eq(s.faqs.id, id)).returning();
  auditNote({ target: row ? label(row) : undefined });
  done();
}, { module: "faq", action: "delete" });

export const reorderFaqs = adminAction(z.object({ ids: z.array(z.number().int()).max(500) }), async ({ ids }) => {
  const d = db();
  const existing = new Set((await d.select({ id: s.faqs.id }).from(s.faqs).orderBy(asc(s.faqs.sort))).map((r) => r.id));
  await d.transaction(async (tx) => {
    for (const [i, id] of ids.entries()) if (existing.has(id)) await tx.update(s.faqs).set({ sort: i }).where(eq(s.faqs.id, id));
  });
  done();
}, { module: "faq", action: "reorder" });
