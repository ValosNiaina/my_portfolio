import { desc, eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { DOCS, LANGS, downloadStats } from "@/lib/downloads";
import { PageHead } from "@/components/admin/ui";
import { DownloadsClient, type SlotView } from "./DownloadsClient";

export const dynamic = "force-dynamic";

export default async function DownloadsPage() {
  await requireAdminPage();
  const [set, stats, pdfs] = await Promise.all([
    getSetting("downloads"),
    downloadStats(),
    db().select({ key: s.media.key, url: s.media.url, name: s.media.name, bytes: s.media.bytes, createdAt: s.media.createdAt })
      .from(s.media).where(eq(s.media.kind, "pdf")).orderBy(desc(s.media.createdAt)).limit(200),
  ]);
  const byKey = new Map(pdfs.map((p) => [p.key, p]));
  const slots: SlotView[] = DOCS.flatMap((doc) => LANGS.map((lang) => {
    const key = set[doc]?.[lang] ?? null;
    const f = key ? byKey.get(key) : undefined;
    return {
      doc, lang,
      file: f ? { key: f.key, url: f.url, name: f.name, bytes: f.bytes ?? 0, updatedAt: f.createdAt.toISOString() } : null,
      missing: !!key && !f,
      total: stats[`${doc}:${lang}`]?.total ?? 0,
      recent: stats[`${doc}:${lang}`]?.recent ?? 0,
    };
  }));
  return (
    <>
      <PageHead title="CV & portfolio PDF" sub="Your own PDFs, one per language. The download buttons appear in About and in the footer of the site as soon as a file is online, and stay hidden otherwise." />
      <DownloadsClient slots={slots} library={pdfs.map((p) => ({ key: p.key, name: p.name || p.key.split("/").pop()! }))} />
    </>
  );
}
