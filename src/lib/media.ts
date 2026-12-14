import "server-only";
import sharp from "sharp";
import { desc, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { listStoredKeys, publicUrl, readStored } from "@/lib/storage";

export type MediaRow = typeof s.media.$inferSelect;
export type Use = { where: string; label: string; href: string };

const KEY_RE = /(?:projects|profile|testimonials|tools|brands|seo|library|downloads)\/\d{4}-\d{2}\/[0-9a-f-]{36}\.(?:webp|svg|pdf|mp4|webm)/g;
export const isLibraryKey = (k: string) => new RegExp(`^${KEY_RE.source}$`).test(k);
const kindOf = (key: string) => (/\.pdf$/i.test(key) ? "pdf" : /\.(mp4|webm)$/i.test(key) ? "video" : "image");
const mimeOf = (key: string) => ({ webp: "image/webp", svg: "image/svg+xml", pdf: "application/pdf", mp4: "video/mp4", webm: "video/webm" } as Record<string, string>)[key.split(".").pop()!.toLowerCase()] ?? "";

const SETTING_PAGE: Record<string, [string, string]> = {
  profile: ["/admin/profile", "Profile"], seo: ["/admin/seo", "Search & sharing"], toolkit: ["/admin/content", "Toolkit"],
  stats: ["/admin/content", "Site content"], site: ["/admin/settings", "Settings"], downloads: ["/admin/downloads", "CV & portfolio PDF"],
};

type Rows = Record<string, unknown>[];
const rows = async (q: ReturnType<typeof sql>) => (await db().execute(q)) as unknown as Rows;

/** Where each file is used: projects, galleries, testimonials, brands, settings, FAQ, email templates. */
export async function usageMap(): Promise<Map<string, Use[]>> {
  const map = new Map<string, Use[]>();
  const add = (text: string, u: Use) => {
    for (const k of new Set(text.match(KEY_RE) ?? [])) {
      const list = map.get(k) ?? [];
      if (!list.some((x) => x.href === u.href && x.label === u.label)) list.push(u);
      map.set(k, list);
    }
  };
  const [projects, gallery, testimonials, brands, settings, faqs, templates] = await Promise.all([
    rows(sql`select id, title_en, row_to_json(p)::text as j from projects p`),
    rows(sql`select i.project_id, p.title_en, row_to_json(i)::text as j from project_images i join projects p on p.id = i.project_id`),
    rows(sql`select id, name, row_to_json(t)::text as j from testimonials t`),
    rows(sql`select id, name, row_to_json(b)::text as j from brands b`),
    rows(sql`select key, value::text as j from settings`),
    rows(sql`select id, question_en, row_to_json(f)::text as j from faqs f`),
    rows(sql`select id, name, row_to_json(e)::text as j from email_templates e`),
  ]);
  for (const r of projects) add(String(r.j), { where: "Project", label: String(r.title_en ?? ""), href: `/admin/projects/${r.id}` });
  for (const r of gallery) add(String(r.j), { where: "Project gallery", label: String(r.title_en ?? ""), href: `/admin/projects/${r.project_id}` });
  for (const r of testimonials) add(String(r.j), { where: "Testimonial", label: String(r.name ?? ""), href: "/admin/testimonials" });
  for (const r of brands) add(String(r.j), { where: "Trusted brand", label: String(r.name ?? ""), href: "/admin/brands" });
  for (const r of settings) { const [href, label] = SETTING_PAGE[String(r.key)] ?? ["/admin/settings", "Settings"]; add(String(r.j), { where: "Settings", label, href }); }
  for (const r of faqs) add(String(r.j), { where: "FAQ", label: String(r.question_en ?? ""), href: "/admin/faq" });
  for (const r of templates) add(String(r.j), { where: "Email template", label: String(r.name ?? ""), href: "/admin/email-templates" });
  return map;
}

export async function listMedia() {
  return db().select().from(s.media).orderBy(desc(s.media.createdAt), desc(s.media.id)).limit(1000);
}

/**
 * First inventory: files already used in the content or already in storage get a library entry
 * (size and, for images, dimensions read from the file). Safe to run again: existing entries are kept.
 */
export async function inventory() {
  const known = new Set((await db().select({ key: s.media.key }).from(s.media)).map((r) => r.key));
  const used = await usageMap();
  const stored = await listStoredKeys().catch(() => []);
  const sizes = new Map(stored.map((x) => [x.key, x.bytes]));
  const keys = [...new Set([...used.keys(), ...stored.map((x) => x.key)])].filter((k) => !known.has(k));
  let added = 0;
  for (const key of keys.slice(0, 500)) {
    const kind = kindOf(key);
    let width: number | null = null, height: number | null = null, bytes = sizes.get(key) ?? null;
    if (kind === "image") {
      const buf = await readStored(key);
      if (!buf) continue; // referenced but missing from storage: nothing to catalogue
      bytes = buf.length;
      const m = await sharp(buf).metadata().catch(() => null);
      width = m?.width ?? null; height = m?.height ?? null;
    }
    const r = await db().insert(s.media).values({ key, url: publicUrl(key), kind, mime: mimeOf(key), bytes, width, height, name: key.split("/").pop() ?? "", folder: key.split("/")[0] })
      .onConflictDoNothing().returning({ id: s.media.id });
    added += r.length;
  }
  return added;
}

/** Text and JSON columns of the content tables, where a file key can appear. */
const CONTENT_TABLES = ["projects", "project_images", "testimonials", "brands", "settings", "faqs", "email_templates"];

/**
 * Replace a file everywhere it is used: every text/JSON column that contains the old key
 * (keys are unique, and each URL contains its key) gets the new one, in one transaction.
 */
export async function swapReferences(oldKey: string, newKey: string) {
  const one = new RegExp(`^${KEY_RE.source}$`);
  if (!one.test(oldKey) || !one.test(newKey)) throw new Error("bad key");
  const cols = await rows(sql`select table_name, column_name, data_type from information_schema.columns
    where table_schema = 'public' and table_name in (${sql.join(CONTENT_TABLES.map((t) => sql`${t}`), sql`, `)}) and data_type in ('text', 'character varying', 'jsonb', 'json')`);
  let changed = 0;
  await db().transaction(async (tx) => {
    for (const c of cols) {
      const t = sql.identifier(String(c.table_name)), col = sql.identifier(String(c.column_name));
      const cast = sql.raw(String(c.data_type) === "character varying" ? "text" : String(c.data_type));
      const r = (await tx.execute(sql`update ${t} set ${col} = replace(${col}::text, ${oldKey}, ${newKey})::${cast} where ${col}::text like ${"%" + oldKey + "%"}`)) as unknown as { count?: number };
      changed += Number(r.count ?? 0);
    }
  });
  return changed;
}
