import { eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { inventory, listMedia, usageMap } from "@/lib/media";
import { PageHead } from "@/components/admin/ui";
import { MediaLibrary } from "./MediaLibrary";

export default async function MediaPage({ searchParams }: PageProps<"/admin/media">) {
  await requireAdminPage();
  // first visit: files already used on the site / already in storage get their library entry
  const [flag] = await db().select().from(s.settings).where(eq(s.settings.key, "media_inventory"));
  if (!flag) {
    await inventory().catch((e) => console.error("[media] inventory failed", e));
    await db().insert(s.settings).values({ key: "media_inventory", value: { done: new Date().toISOString() } }).onConflictDoNothing();
  }
  const [rows, uses] = await Promise.all([listMedia(), usageMap()]);
  const focus = Number((await searchParams).file);
  return (
    <>
      <PageHead title="Media library" sub="Every image, PDF and short video of the site in one place. Images you upload in the other pages appear here too. Long videos are better on YouTube or Vimeo." />
      <MediaLibrary focus={Number.isInteger(focus) ? focus : null} items={rows.map((m) => ({
        id: m.id, key: m.key, url: m.url, kind: m.kind, mime: m.mime, bytes: m.bytes, width: m.width, height: m.height, name: m.name,
        altEn: m.altEn, altFr: m.altFr, tags: m.tags, folder: m.folder, createdAt: m.createdAt.toISOString(), uses: uses.get(m.key) ?? [],
      }))} />
    </>
  );
}
