import { requireAdminPage } from "@/lib/auth";
import { getCatalog, getSetting } from "@/lib/data";
import { getPromotions } from "@/lib/pricing";
import { PageHead } from "@/components/admin/ui";
import { PromotionsManager } from "./PromotionsManager";

export const dynamic = "force-dynamic";

export default async function PromotionsPage() {
  await requireAdminPage();
  const [promos, catalog, site, pricing] = await Promise.all([getPromotions(), getCatalog({ includeInactive: true }), getSetting("site"), getSetting("pricing")]);
  // compact catalogue for targeting and previews (both stored prices)
  const cats = catalog.map((c) => ({
    id: c.id, titleEn: c.titleEn, titleFr: c.titleFr,
    subs: c.subs.map((s) => ({ id: s.id, titleEn: s.titleEn, titleFr: s.titleFr })),
    services: [...c.subs.flatMap((s) => s.services), ...c.loose].map((v) => ({
      id: v.id, subcategoryId: v.subcategoryId, nameEn: v.nameEn, nameFr: v.nameFr, price: v.price, priceMga: v.priceMga, priceMode: v.priceMode, active: v.active,
    })),
  }));
  return (
    <>
      <PageHead
        title="Promotions"
        sub="Discounts start and end on their own at the dates you set. Prices are calculated on the server; only one promotion applies to a service (no stacking)."
      />
      <PromotionsManager promos={promos} cats={cats} currency={site.currency} pricesVisible={pricing.visible} />
    </>
  );
}
