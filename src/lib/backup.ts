import "server-only";
import { gunzipSync, gzipSync } from "node:zlib";
import { and, desc, eq, lt, notInArray, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { purgeImage } from "@/lib/storage";
import { runReminders } from "@/lib/reminders";
import { notify } from "@/lib/notifications";
import { purgeEmailLog } from "@/lib/email-templates";
import { dailyFx } from "@/lib/fx";

/**
 * Backups of the site content, kept in the database.
 *
 * Included: everything you manage in the dashboard and everything clients
 * sent (orders, messages, leads), plus visitor reactions and notifications.
 * Never included: the admin account (password), sessions, sign-in attempts,
 * the activity log (append-only) and the raw visitor statistics (large,
 * can be rebuilt by visits; deleting them is a separate dashboard action).
 */
import { DEFAULT_CATEGORIES } from "@/lib/project-categories-core";

export const BACKUP_TABLES = [
  "settings", "service_categories", "service_subcategories", "services", "project_categories", "projects", "project_images",
  "testimonials", "brands", "faqs", "promotions", "orders", "notifications", "reactions", "email_templates", "email_log", "quotes", "quote_lines", "payments", "appointments", "reminders", "media",
  "client_projects", "deliverables", "deliverable_versions", "client_comments", "approvals",
  "plans", "subscriptions", "subscription_periods",
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

export const FORMAT = "valos-niaina-portfolio-backup";
const KEEP = 30;
const TRASH_DAYS = 30;

export type BackupFile = {
  format: typeof FORMAT;
  version: 1;
  createdAt: string;
  /** number of database migrations applied when the backup was made */
  schema: number;
  tables: Record<BackupTable, Record<string, unknown>[]>;
};

type Rows = Record<string, unknown>[];
const rows = async (q: ReturnType<typeof sql>) => (await db().execute(q)) as unknown as Rows;

async function schemaVersion() {
  const r = await rows(sql`select count(*)::int as n from drizzle.__drizzle_migrations`).catch(() => [{ n: 0 }]);
  return Number(r[0]?.n ?? 0);
}

/** Every row of the backed-up tables, as Postgres JSON (snake_case columns, exact types). */
export async function exportContent(): Promise<BackupFile> {
  const tables = {} as BackupFile["tables"];
  for (const t of BACKUP_TABLES) {
    const r = await rows(sql`select coalesce(json_agg(x), '[]'::json) as data from ${sql.identifier(t)} x`);
    tables[t] = (r[0]?.data as Rows) ?? [];
  }
  return { format: FORMAT, version: 1, createdAt: new Date().toISOString(), schema: await schemaVersion(), tables };
}

export const countsOf = (f: BackupFile) => Object.fromEntries(BACKUP_TABLES.map((t) => [t, f.tables[t]?.length ?? 0]));
export const pack = (f: BackupFile) => gzipSync(Buffer.from(JSON.stringify(f)), { level: 9 });

/** Read a backup (gzipped or plain JSON) and check its shape. Throws a readable message. */
export function unpack(buf: Buffer): BackupFile {
  let text: string;
  try {
    text = (buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf, { maxOutputLength: 200 * 1024 * 1024 }) : buf).toString("utf8");
  } catch { throw new Error("This file can't be read (damaged or not a backup)."); }
  let f: BackupFile;
  try { f = JSON.parse(text); } catch { throw new Error("This file is not a backup of this site."); }
  if (!f || f.format !== FORMAT || f.version !== 1 || typeof f.tables !== "object") throw new Error("This file is not a backup of this site.");
  for (const t of BACKUP_TABLES) {
    const v = f.tables[t] ?? [];
    if (!Array.isArray(v) || v.some((r) => !r || typeof r !== "object" || Array.isArray(r))) throw new Error("This backup is damaged.");
    f.tables[t] = v;
  }
  return f;
}

/** Create a backup row. kind: auto | manual | before_restore | uploaded. */
export async function createBackup(kind: string, by: string, file?: BackupFile) {
  try {
    const f = file ?? (await exportContent());
    const data = pack(f);
    const [row] = await db().insert(s.backups).values({ kind, createdBy: by, sizeBytes: data.length, counts: countsOf(f), data })
      .returning({ id: s.backups.id });
    await prune();
    return { ok: true as const, id: row.id, size: data.length };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db().insert(s.backups).values({ kind, createdBy: by, status: "failed", error: msg.slice(0, 500) }).catch(() => {});
    return { ok: false as const, error: msg };
  }
}

/** Keep the 30 most recent backups. */
async function prune() {
  const keep = (await db().select({ id: s.backups.id }).from(s.backups).orderBy(desc(s.backups.createdAt), desc(s.backups.id)).limit(KEEP)).map((r) => r.id);
  if (keep.length) await db().delete(s.backups).where(notInArray(s.backups.id, keep));
}

export async function loadBackup(id: number) {
  const [b] = await db().select().from(s.backups).where(and(eq(s.backups.id, id), eq(s.backups.status, "ok")));
  if (!b?.data) return null;
  return { row: b, file: unpack(b.data) };
}

/** What a restore would change, table by table, with the names of items that would appear or disappear. */
export async function restorePreview(f: BackupFile) {
  const now = await exportContent();
  const name: Partial<Record<BackupTable, (r: Record<string, unknown>) => string>> = {
    projects: (r) => String(r.title_en ?? ""), services: (r) => String(r.name_en ?? ""), service_categories: (r) => String(r.title_en ?? ""), project_categories: (r) => String(r.name_en ?? ""),
    testimonials: (r) => String(r.name ?? ""), brands: (r) => String(r.name ?? ""), faqs: (r) => String(r.question_en || r.question_fr || ""), email_templates: (r) => String(r.name ?? ""), quotes: (r) => `${r.number} · ${r.client_name}`, payments: (r) => `${r.paid_on} · ${r.label || r.client}`, appointments: (r) => `${String(r.starts_at).slice(0, 16)} · ${r.name}`, promotions: (r) => String(r.name ?? ""),
    orders: (r) => `${r.ref} · ${r.name}`,
  };
  return BACKUP_TABLES.map((t) => {
    const cur = now.tables[t], next = f.tables[t];
    const label = name[t];
    const ids = (l: Rows) => new Set(l.map((r) => String(r.id ?? r.key)));
    const curIds = ids(cur), nextIds = ids(next);
    return {
      table: t, now: cur.length, backup: next.length,
      removed: label ? cur.filter((r) => !nextIds.has(String(r.id ?? r.key))).map(label).slice(0, 8) : [],
      added: label ? next.filter((r) => !curIds.has(String(r.id ?? r.key))).map(label).slice(0, 8) : [],
    };
  });
}

/**
 * Replace the content tables with the backup, in one transaction (all or
 * nothing). Only columns that exist today are written; columns added since
 * the backup get their default value.
 */
export async function restoreContent(f: BackupFile) {
  const current = await schemaVersion();
  if (f.schema > current) throw new Error("This backup comes from a newer version of the site. Deploy the latest version first.");
  await db().transaction(async (tx) => {
    const ex = async (q: ReturnType<typeof sql>) => (await tx.execute(q)) as unknown as Rows;
    await ex(sql.raw(`truncate ${BACKUP_TABLES.map((t) => `"${t}"`).join(", ")}`));
    for (const t of BACKUP_TABLES) {
      const list = f.tables[t];
      if (!list.length) continue;
      const cols = (await ex(sql`select column_name from information_schema.columns where table_schema = 'public' and table_name = ${t}`)).map((r) => String(r.column_name));
      const present = cols.filter((c) => list.some((r) => c in r));
      if (!present.length) continue;
      const colList = sql.raw(present.map((c) => `"${c}"`).join(", "));
      // json_populate_recordset converts every value to the column's real type
      for (let i = 0; i < list.length; i += 500) {
        const chunk = JSON.stringify(list.slice(i, i + 500));
        await ex(sql`insert into ${sql.identifier(t)} (${colList}) select ${colList} from json_populate_recordset(null::${sql.identifier(t)}, ${chunk}::json)`);
      }
      if (cols.includes("id"))
        await ex(sql`select setval(pg_get_serial_sequence(${t}, 'id'), coalesce((select max(id) from ${sql.identifier(t)}), 1), (select count(*) > 0 from ${sql.identifier(t)}))`);
    }
    // Backups made before portfolio categories existed carry the old filter name ("discipline") on each
    // project: rebuild the categories from it so no project loses its filter.
    const legacy = f.tables.projects.filter((r) => typeof r.discipline === "string" && r.discipline && r.project_category_id == null);
    if (legacy.length) {
      if (!f.tables.project_categories.length)
        for (const [i, c] of DEFAULT_CATEGORIES.entries())
          await ex(sql`insert into project_categories (slug, name_en, name_fr, sort) values (${c.slug}, ${c.nameEn}, ${c.nameFr}, ${i}) on conflict (slug) do nothing`);
      for (const r of legacy) {
        const slug = String(r.discipline);
        await ex(sql`insert into project_categories (slug, name_en, name_fr, sort) values (${slug}, ${slug}, ${slug}, 100) on conflict (slug) do nothing`);
        await ex(sql`update projects set project_category_id = (select id from project_categories where slug = ${slug}) where id = ${Number(r.id)} and project_category_id is null`);
      }
    }
  });
  // images of the restored content come back into use: take them out of the trash
  const text = JSON.stringify({ ...f.tables, media: [] }); // the library lists every file: not a use
  const trash = await db().select().from(s.fileTrash);
  const back = trash.filter((x) => text.includes(x.key)).map((x) => x.key);
  for (const k of back) await db().delete(s.fileTrash).where(eq(s.fileTrash.key, k));
  return { imagesRecovered: back.length };
}

/** Really delete images that have been in the trash for 30 days and are not used again. */
export async function purgeTrash() {
  const old = await db().select().from(s.fileTrash).where(lt(s.fileTrash.deletedAt, new Date(Date.now() - TRASH_DAYS * 86400_000)));
  if (!old.length) return 0;
  const used = JSON.stringify({ ...(await exportContent()).tables, media: [] }); // the library lists every file: not a use
  let n = 0;
  for (const f of old) {
    if (!used.includes(f.key)) { await purgeImage(f.key); n++; }
    await db().delete(s.fileTrash).where(eq(s.fileTrash.key, f.key));
  }
  return n;
}

/** The daily job: one automatic backup per day (skipped if one exists from the last 20 hours), then the trash. */
export async function dailyJob(by: string, o: { cron?: boolean } = {}) {
  // one run at a time (several dashboard pages or the cron may start it together):
  // claim a short-lived row; a claim older than 10 minutes is considered stale
  const claim = await rows(sql`insert into login_attempts (key, count, window_start) values ('lock:daily-backup', 1, now())
    on conflict (key) do update set window_start = now() where login_attempts.window_start < now() - interval '10 minutes' returning key`);
  if (!claim.length) return { backup: null, purged: 0 };
  try { return await runDaily(by, o.cron === true); } finally {
    await db().delete(s.loginAttempts).where(eq(s.loginAttempts.key, "lock:daily-backup")).catch(() => {});
  }
}

async function runDaily(by: string, cron: boolean) {
  const [last] = await db().select({ at: s.backups.createdAt }).from(s.backups)
    .where(and(eq(s.backups.kind, "auto"), eq(s.backups.status, "ok"))).orderBy(desc(s.backups.createdAt)).limit(1);
  let result: Awaited<ReturnType<typeof createBackup>> | null = null;
  if (!last || Date.now() - last.at.getTime() > 20 * 3600_000) {
    result = await createBackup("auto", by);
    if (!result.ok) await notify({ type: "backup_failed", href: "/admin/backups", data: { error: result.error.slice(0, 140) } });
  }
  const purged = await purgeTrash().catch((e) => { console.error("[backup] trash purge failed", e); return 0; });
  await purgeEmailLog().catch((e) => console.error("[backup] email log purge failed", e));
  await runReminders({ cron }).catch((e) => console.error("[reminders] daily run failed", e));
  await dailyFx().catch((e) => console.error("[fx] daily update failed", e));
  return { backup: result, purged };
}
