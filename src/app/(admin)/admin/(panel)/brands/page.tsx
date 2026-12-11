import { asc } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { getSetting } from "@/lib/data";
import { PageHead } from "@/components/admin/ui";
import { BrandsManager } from "./BrandsManager";

export default async function BrandsPage() {
  await requireAdminPage();
  const [rows, display] = await Promise.all([
    db().select().from(s.brands).orderBy(asc(s.brands.sort), asc(s.brands.id)),
    getSetting("brands"),
  ]);
  return (
    <>
      <PageHead
        title="Trusted brands"
        sub="Only companies you have really worked with, or that gave you permission to show their logo. The section stays hidden on the website until a brand is published."
      />
      <BrandsManager
        display={display}
        items={rows.map((r) => ({
          id: r.id, name: r.name, url: r.url, descriptionEn: r.descriptionEn, descriptionFr: r.descriptionFr, altText: r.altText, since: r.since,
          logoUrl: r.logoUrl, logoKey: r.logoKey, logoWidth: r.logoWidth, logoHeight: r.logoHeight, invertDark: r.invertDark, permission: r.permission, published: r.published,
        }))}
      />
    </>
  );
}
