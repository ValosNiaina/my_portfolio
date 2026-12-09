import type { Metadata } from "next";
import { getCatalog } from "@/lib/data";
import { getDict } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { ServicesList } from "@/components/services/ServicesList";
import { RevealText } from "@/components/ui/RevealText";
import { FinalCta } from "@/components/home/FinalCta";

export async function generateMetadata({ params }: PageProps<"/[locale]/services">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = getDict(locale);
  return { title: t.nav.services, description: t.services.pageIntro, alternates: { canonical: `/${locale}/services`, languages: { en: "/en/services", fr: "/fr/services" } } };
}

export default async function ServicesPage({ params }: PageProps<"/[locale]/services">) {
  const t = getDict((await params).locale as Locale);
  const catalog = await getCatalog();
  return (
    <>
      <section className="wrap pt-40 md:pt-52 pb-10">
        <p className="label mb-6">{t.services.pageLabel}</p>
        <RevealText as="h1" lines={t.services.pageTitle} className="display" immediate delay={0.3} />
        <p className="lead text-[var(--muted)] mt-10 max-w-[44ch]">{t.services.pageIntro}</p>
      </section>
      <ServicesList catalog={catalog} />
      <FinalCta />
    </>
  );
}
