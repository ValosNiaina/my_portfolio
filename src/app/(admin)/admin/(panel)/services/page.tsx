import { requireAdminPage } from "@/lib/auth";
import { getCatalog, getSetting } from "@/lib/data";
import { getPromotions } from "@/lib/pricing";
import { PageHead } from "@/components/admin/ui";
import { ServicesManager } from "./ServicesManager";
import { PricingVisibility } from "./PricingVisibility";
import { ExchangeRate } from "./ExchangeRate";
import { fxStatus, FX_PROVIDERS } from "@/lib/fx";
import { FX_MAX_AGE_DAYS, FX_REFRESH_HOURS } from "@/lib/fx-core";
import { adminT } from "@/lib/admin/i18n-server";

export default async function ServicesAdmin() {
  await requireAdminPage();
  const t = await adminT();
  const [catalog, site, pricing, promos] = await Promise.all([getCatalog({ includeInactive: true }), getSetting("site"), getSetting("pricing"), getPromotions()]);
  const fx = await fxStatus();
  return (
    <>
      <PageHead title="Services & pricing" sub={t("Two separate prices per service: International in {cur} (visitors outside Madagascar) and Madagascar in Ariary. They are never converted into each other; visitors in US-dollar countries see the {cur} price shown in USD (see Exchange rate). A missing price shows “On quote” in that market.", { cur: site.currency })} />
      <PricingVisibility visible={pricing.visible} hiddenLabel={pricing.hiddenLabel} showMga={pricing.showMga !== false} />
      <ExchangeRate fx={fx} siteCurrency={site.currency} providers={FX_PROVIDERS} refreshHours={FX_REFRESH_HOURS} maxAgeDays={FX_MAX_AGE_DAYS} />
      <ServicesManager catalog={catalog} currency={site.currency} promos={promos} />
    </>
  );
}
