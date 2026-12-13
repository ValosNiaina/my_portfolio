import { pageMeta } from "@/lib/seo";
import type { Metadata } from "next";
import { Suspense } from "react";
import { getCatalog } from "@/lib/data";
import { getDict } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { OrderWizard } from "@/components/order/OrderWizard";
import { RevealText } from "@/components/ui/RevealText";

export async function generateMetadata({ params }: PageProps<"/[locale]/order">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  return pageMeta(locale, "/order", { title: getDict(locale).order.title, description: getDict(locale).contact.orderText, page: "order" });
}

export default async function OrderPage({ params }: PageProps<"/[locale]/order">) {
  const t = getDict((await params).locale as Locale);
  const catalog = await getCatalog();
  return (
    <>
      <section className="wrap pt-40 md:pt-52 pb-14">
        <p className="label mb-6">{t.nav.services}</p>
        <RevealText as="h1" lines={[t.order.title]} className="display" immediate delay={0.3} />
      </section>
      <Suspense>
        <OrderWizard catalog={catalog} />
      </Suspense>
    </>
  );
}
