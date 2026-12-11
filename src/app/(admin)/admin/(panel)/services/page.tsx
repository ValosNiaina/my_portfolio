import { requireAdminPage } from "@/lib/auth";
import { getCatalog, getSetting } from "@/lib/data";
import { getPromotions } from "@/lib/pricing";
import { PageHead } from "@/components/admin/ui";
import { ServicesManager } from "./ServicesManager";
import { PricingVisibility } from "./PricingVisibility";
import { adminT } from "@/lib/admin/i18n-server";

export default async function ServicesAdmin() {
  await requireAdminPage();
  const t = await adminT();
  const [catalog, site, pricing, promos] = await Promise.all([getCatalog({ includeInactive: true }), getSetting("site"), getSetting("pricing"), getPromotions()]);
  return (
    <>
      <PageHead title="Services & pricing" sub={t("Two separate prices per service: International in {cur} (visitors outside Madagascar) and Madagascar in Ariary. They are never converted. A missing price shows “On quote” in that market.", { cur: site.currency })} />
      <PricingVisibility visible={pricing.visible} hiddenLabel={pricing.hiddenLabel} />
      <ServicesManager catalog={catalog} currency={site.currency} promos={promos} />
    </>
  );
}
