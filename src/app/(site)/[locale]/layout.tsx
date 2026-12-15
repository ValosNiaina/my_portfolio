import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "@fontsource-variable/inter-tight";
import "@fontsource-variable/inter-tight/wght-italic.css";
import "@fontsource/instrument-serif/400-italic.css";
import "../../globals.css";
import { isLocale, locales, type Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dictionaries";
import { getSetting, getSiteData } from "@/lib/data";
import { alternates, indexingAllowed, ogImage, siteBase } from "@/lib/seo";
import { getVisitorPricing, pricingFor } from "@/lib/pricing";
import { publicDownloads } from "@/lib/downloads";
import { SiteProvider } from "@/components/providers/SiteProvider";
import { Preloader } from "@/components/layout/Preloader";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { SmoothScroll } from "@/components/layout/SmoothScroll";
import { Tuner } from "@/components/work/Tuner";
import { Analytics } from "@/components/layout/Analytics";
import { ConsentBanner } from "@/components/layout/ConsentBanner";

export const generateStaticParams = () => locales.map((locale) => ({ locale }));

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const [{ profile }, seo, base, index] = await Promise.all([getSiteData(), getSetting("seo"), siteBase(), indexingAllowed()]);
  const t = getDict(locale);
  const fr = locale === "fr";
  const title = (fr ? seo.titleFr : seo.titleEn) || `${profile.artistName} · ${fr ? profile.role.fr : profile.role.en}`;
  const description = (fr ? seo.descriptionFr : seo.descriptionEn) || t.hero.intro;
  const gen = ogImage(locale, { page: "home" });
  const image = seo.imageUrl && !process.env.PAGES_EXPORT
    ? { url: `/api/og/share?v=${encodeURIComponent((seo.imageKey ?? seo.imageUrl).slice(-24))}`, width: 1200, height: 630, alt: (fr ? seo.imageAltFr || seo.imageAltEn : seo.imageAltEn || seo.imageAltFr) || title }
    : gen ? { url: gen, width: 1200, height: 630, alt: title } : null;
  const images = image ? [image] : undefined;
  return {
    metadataBase: new URL(base + "/"),
    title: { default: title, template: `%s · ${profile.artistName}` },
    description,
    alternates: alternates(locale, ""),
    openGraph: {
      title, description, type: "website", locale: fr ? "fr_FR" : "en_US", alternateLocale: fr ? "en_US" : "fr_FR",
      siteName: profile.artistName, images,
    },
    twitter: { card: "summary_large_image", title, description, images },
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
    ...(seo.googleVerification ? { verification: { google: seo.googleVerification } } : {}),
  };
}

const themeScript = (fallback: string) =>
  `try{var t=localStorage.getItem("theme");document.documentElement.dataset.theme=(t==="light"||t==="dark")?t:${JSON.stringify(fallback)}}catch(e){}`;

export default async function SiteLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const { profile, socials, availability, site, pricing: stored } = await getSiteData();
  const [v, downloads] = await Promise.all([getVisitorPricing(site.currency), publicDownloads()]);
  const market = { market: v.market, currency: v.currency, source: v.source }; // the country itself is not sent to the browser
  const pricing = pricingFor(stored, v);
  const t = getDict(locale);
  return (
    <html lang={locale} data-theme={site.defaultTheme} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript(site.defaultTheme) }} />
      </head>
      <body className="noise" {...(pricing.visible ? { "data-price-currency": v.currency } : {})}>
        <SiteProvider value={{ locale, t, data: { profile, socials, availability, site, pricing, market, downloads } }}>
          <SmoothScroll />
          <Tuner />
          <Preloader />
          <Header />
          {children}
          <Footer />
          <Analytics />
          <ConsentBanner />
        </SiteProvider>
      </body>
    </html>
  );
}
