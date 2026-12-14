"use server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { deleteImage } from "@/lib/storage";
import { inventory, swapReferences, usageMap } from "@/lib/media";
import { refreshAdmin } from "@/lib/revalidate";
import { auditNote, changesBetween } from "@/lib/audit";
import { adminAction, userError } from "./action";

const AUDIT = "media";

async function load(id: number) {
  const [m] = await db().select().from(s.media).where(eq(s.media.id, id));
  if (!m) throw userError("This file is no longer in the library.");
  return m;
}

export const updateMedia = adminAction(z.object({
  id: z.number().int(), name: z.string().trim().max(200), altEn: z.string().trim().max(300), altFr: z.string().trim().max(300),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(20),
}), async ({ id, ...v }) => {
  const old = await load(id);
  const tags = [...new Set(v.tags)];
  await db().update(s.media).set({ ...v, tags, updatedAt: new Date() }).where(eq(s.media.id, id));
  auditNote({ target: old.name || old.key, changes: changesBetween(old, { ...v, tags }, ["name", "altEn", "altFr", "tags"]) });
  refreshAdmin();
}, { module: AUDIT, action: "update" });

/** Deleting is refused while the file is used; otherwise it goes to the trash (really removed after 30 days). */
export const deleteMedia = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const m = await load(id);
  const uses = (await usageMap()).get(m.key) ?? [];
  if (uses.length) throw userError("This file is used on the site. Remove it from those places first (see “Used in”).");
  await db().delete(s.media).where(eq(s.media.id, id));
  await deleteImage(m.key);
  auditNote({ target: m.name || m.key });
  refreshAdmin();
}, { module: AUDIT, action: "delete" });

/** Put a newly uploaded file in place of an old one everywhere it is used; the old file goes to the trash. */
export const replaceMedia = adminAction(z.object({ id: z.number().int(), newKey: z.string().max(200) }), async ({ id, newKey }) => {
  const m = await load(id);
  const [n] = await db().select().from(s.media).where(eq(s.media.key, newKey));
  if (!n || n.id === m.id) throw userError("The new file was not found. Upload it again.");
  if (n.kind !== m.kind) throw userError("Replace a file with one of the same type (image with image, PDF with PDF, video with video).");
  const changed = await swapReferences(m.key, n.key);
  await db().update(s.media).set({ altEn: n.altEn || m.altEn, altFr: n.altFr || m.altFr, tags: [...new Set([...m.tags, ...n.tags])], name: n.name || m.name, updatedAt: new Date() }).where(eq(s.media.id, n.id));
  await db().delete(s.media).where(eq(s.media.id, m.id));
  await deleteImage(m.key);
  auditNote({ entityId: n.id, target: m.name || m.key, changes: [{ field: "file", from: m.key, to: n.key }] });
  refreshAdmin();
  return { id: n.id, changed };
}, { module: AUDIT, action: "replace" });

export const runInventory = adminAction(z.object({}), async () => {
  const added = await inventory();
  auditNote({ target: `${added} files` });
  refreshAdmin();
  return added;
}, { module: AUDIT, action: "inventory" });

/** For the "Choose from the library" picker in image fields. */
export const pickerMedia = adminAction(z.object({ q: z.string().trim().max(100) }), async ({ q }) => {
  const like = `%${q.replace(/[%_]/g, "")}%`;
  return db().select({ id: s.media.id, key: s.media.key, url: s.media.url, width: s.media.width, height: s.media.height, name: s.media.name, altEn: s.media.altEn })
    .from(s.media)
    .where(and(eq(s.media.kind, "image"), q ? or(ilike(s.media.name, like), ilike(s.media.altEn, like), ilike(s.media.altFr, like), ilike(s.media.folder, like)) : undefined))
    .orderBy(desc(s.media.createdAt)).limit(120);
});
