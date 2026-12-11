import { requireAdminPage } from "@/lib/auth";
import { getCatalog, getSetting } from "@/lib/data";
import { PageHead } from "@/components/admin/ui";
import { ServicesManager } from "./ServicesManager";
import { PricingVisibility } from "./PricingVisibility";
import { adminT } from "@/lib/admin/i18n-server";

export default async function ServicesAdmin() {
  await requireAdminPage();
  const t = await adminT();
  const [catalog, site, pricing] = await Promise.all([getCatalog({ includeInactive: true }), getSetting("site"), getSetting("pricing")]);
  return (
    <>
      <PageHead title="Services & pricing" sub={t("Prices in {cur} (change in Settings). Services without a price show “On quote / Request a quote”.", { cur: site.currency })} />
      <PricingVisibility visible={pricing.visible} />
      <ServicesManager catalog={catalog} currency={site.currency} />
    </>
  );
}
