import type { Metadata } from "next";
import { getCatalog, getPublishedProjects } from "@/lib/data";
import { toCards, toChips } from "@/lib/views";
import { getDict } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import { RevealText } from "@/components/ui/RevealText";
import { WorkGrid } from "@/components/work/WorkGrid";
import { FinalCta } from "@/components/home/FinalCta";

export async function generateMetadata({ params }: PageProps<"/[locale]/work">): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  return { title: getDict(locale).nav.work, alternates: { canonical: `/${locale}/work`, languages: { en: "/en/work", fr: "/fr/work" } } };
}

export default async function WorkPage({ params }: PageProps<"/[locale]/work">) {
  const locale = (await params).locale as Locale;
  const t = getDict(locale);
  const [projects, catalog] = await Promise.all([getPublishedProjects(), getCatalog()]);
  return (
    <>
      <section className="wrap pt-40 md:pt-52 pb-16">
        <p className="label mb-6">{t.work.label}{projects.length > 0 && ` · ${projects.length} ${t.work.projects}`}</p>
        <RevealText as="h1" lines={t.work.pageTitle} className="display" immediate delay={0.3} />
      </section>
      <WorkGrid projects={toCards(projects, catalog)} categories={toChips(catalog)} />
      <FinalCta />
    </>
  );
}
