import { requireAdminPage } from "@/lib/auth";
import { getCatalog, getSetting } from "@/lib/data";
import { PageHead } from "@/components/admin/ui";
import { ServicesManager } from "./ServicesManager";

export default async function ServicesAdmin() {
  await requireAdminPage();
  const [catalog, site] = await Promise.all([getCatalog({ includeInactive: true }), getSetting("site")]);
  return (
    <>
      <PageHead title="Services & pricing" sub={`Prices in ${site.currency} (change in Settings). Services without a price show “On quote / Request a quote”.`} />
      <ServicesManager catalog={catalog} currency={site.currency} />
    </>
  );
}
