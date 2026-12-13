import { getCatalog, getPublishedBrands, getPublishedFaqs, getSiteData, getPublishedProjects, getPublishedTestimonials, getSetting } from "@/lib/data";
import { toCards } from "@/lib/views";
import { pick, type Locale } from "@/i18n/config";
import { Hero } from "@/components/home/Hero";
import { About } from "@/components/home/About";
import { Work } from "@/components/home/Work";
import { ServicesOverview } from "@/components/home/ServicesOverview";
import { Pricing } from "@/components/home/Pricing";
import { Process } from "@/components/home/Process";
import { Toolkit } from "@/components/home/Toolkit";
import { Numbers } from "@/components/home/Numbers";
import { Availability } from "@/components/home/Availability";
import { Testimonials } from "@/components/home/Testimonials";
import { FinalCta } from "@/components/home/FinalCta";
import { TrustedBrands } from "@/components/home/TrustedBrands";
import { Faq } from "@/components/home/Faq";
import { localizeFaqs } from "@/lib/faq";
import { jsonLd, siteBase } from "@/lib/seo";

export default async function Home({ params }: PageProps<"/[locale]">) {
  const locale = (await params).locale as Locale;
  const [catalog, projects, testimonials, stats, toolkit, brands, brandsDisplay, faqs] = await Promise.all([
    getCatalog(), getPublishedProjects(), getPublishedTestimonials(), getSetting("stats"), getSetting("toolkit"),
    getPublishedBrands(), getSetting("brands"), getPublishedFaqs(),
  ]);
  const ld = await homeJsonLd(locale, catalog.map((c) => pick(locale, c.titleEn, c.titleFr)));
  const homeFaqs = localizeFaqs(faqs.filter((f) => f.onHome), locale);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
      <Hero expertise={catalog.map((c) => pick(locale, c.titleEn, c.titleFr))} />
      <About />
      <Work projects={toCards(projects, catalog)} />
      <TrustedBrands
        display={brandsDisplay}
        brands={brands.map((b) => ({ id: b.id, name: b.name, url: b.url, descriptionEn: b.descriptionEn, descriptionFr: b.descriptionFr, altText: b.altText,
          since: b.since, logoUrl: b.logoUrl!, logoWidth: b.logoWidth, logoHeight: b.logoHeight, invertDark: b.invertDark }))}
      />
      <ServicesOverview catalog={catalog} />
      <Pricing catalog={catalog} />
      <Process />
      <Toolkit groups={toolkit} />
      <Numbers stats={stats} />
      <Availability />
      <Testimonials items={testimonials.map((x) => ({ id: x.id, name: x.name, role: x.role, textEn: x.textEn, textFr: x.textFr, photoUrl: x.photoUrl }))} />
      <Faq items={homeFaqs} more={localizeFaqs(faqs, locale).length > homeFaqs.length} />
      <FinalCta />
    </>
  );
}

/**
 * schema.org Person + ProfessionalService, from the profile and the real catalogue only.
 * Social profiles are listed only when they are filled in the dashboard.
 */
async function homeJsonLd(locale: Locale, services: string[]) {
  const [{ profile, socials }, base] = await Promise.all([getSiteData(), siteBase()]);
  const abs = (u: string) => (/^https?:\/\//.test(u) ? u : base + u);
  const parts = profile.location.split(",").map((x) => x.trim()).filter(Boolean);
  const address = parts.length ? { "@type": "PostalAddress", addressLocality: parts[0], ...(parts.length > 1 ? { addressCountry: parts[parts.length - 1] } : {}) } : undefined;
  const sameAs = [socials.linkedin, socials.upwork].filter((u) => /^https:\/\//.test(u));
  const role = locale === "fr" ? profile.role.fr : profile.role.en;
  return jsonLd({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person", "@id": `${base}/#person`, name: profile.artistName, jobTitle: role, url: `${base}/${locale}`,
        ...(profile.photoUrl ? { image: abs(profile.photoUrl) } : {}),
        ...(address ? { address } : {}),
        ...(sameAs.length ? { sameAs } : {}),
        knowsLanguage: ["fr", "en"],
      },
      {
        "@type": "ProfessionalService", "@id": `${base}/#service`, name: profile.artistName, description: role, url: `${base}/${locale}`,
        founder: { "@id": `${base}/#person` },
        ...(profile.photoUrl ? { image: abs(profile.photoUrl) } : {}),
        ...(address ? { address } : {}),
        ...(services.length ? { knowsAbout: services } : {}),
        availableLanguage: ["French", "English"],
      },
    ],
  });
}
