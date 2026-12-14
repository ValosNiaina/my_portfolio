"use server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { DOCS, LANGS } from "@/lib/downloads";
import { refreshAdmin, refreshPublicSite } from "@/lib/revalidate";
import { auditNote } from "@/lib/audit";
import { adminAction, userError } from "./action";

const slot = { doc: z.enum(DOCS), lang: z.enum(LANGS) };
const TARGET = { cv: "CV", portfolio: "Portfolio PDF" } as const;

async function save(doc: (typeof DOCS)[number], lang: (typeof LANGS)[number], key: string | null) {
  const cur = await getSetting("downloads");
  const old = cur[doc]?.[lang] ?? null;
  const v = { cv: { ...cur.cv }, portfolio: { ...cur.portfolio } };
  v[doc][lang] = key;
  await db().insert(s.settings).values({ key: "downloads", value: v, updatedAt: new Date() })
    .onConflictDoUpdate({ target: s.settings.key, set: { value: v, updatedAt: new Date() } });
  return old;
}

/**
 * Put an uploaded PDF online for one document and language. Only a PDF that
 * went through the upload checks (it has a media-library row) is accepted.
 * The previous file stays in the media library, where it can be deleted.
 */
export const setDownload = adminAction(z.object({ ...slot, key: z.string().max(200) }), async ({ doc, lang, key }) => {
  const [m] = await db().select().from(s.media).where(and(eq(s.media.key, key), eq(s.media.kind, "pdf")));
  if (!m) throw userError("The PDF was not found. Upload it again.");
  const old = await save(doc, lang, key);
  auditNote({ entityId: `${doc}:${lang}`, target: `${TARGET[doc]} (${lang.toUpperCase()})`, changes: [{ field: "file", from: old, to: m.name || key }] });
  refreshPublicSite();
  refreshAdmin();
}, { module: "downloads", action: "set_pdf" });

/** Take a document offline for one language (the file stays in the media library). */
export const clearDownload = adminAction(z.object(slot), async ({ doc, lang }) => {
  const old = await save(doc, lang, null);
  auditNote({ entityId: `${doc}:${lang}`, target: `${TARGET[doc]} (${lang.toUpperCase()})`, changes: [{ field: "file", from: old, to: null }] });
  refreshPublicSite();
  refreshAdmin();
}, { module: "downloads", action: "remove_pdf" });
