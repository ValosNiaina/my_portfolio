import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "@fontsource-variable/inter-tight";
import "@fontsource/instrument-serif/400-italic.css";
import "../../globals.css";
import { isLocale, locales, type Locale } from "@/i18n/config";
import { getDict } from "@/i18n/dictionaries";
import { getSiteData } from "@/lib/data";
import { getVisitorPricing } from "@/lib/pricing";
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
  const { profile, site } = await getSiteData();
  const t = getDict(locale);
  const title = `${profile.artistName} · ${locale === "fr" ? profile.role.fr : profile.role.en}`;
  return {
    metadataBase: new URL(site.siteUrl.endsWith("/") ? site.siteUrl : site.siteUrl + "/"),
    title: { default: title, template: `%s · ${profile.artistName}` },
    description: t.hero.intro,
    alternates: { canonical: `/${locale}`, languages: { en: "/en", fr: "/fr" } },
    openGraph: { title, description: t.hero.intro, type: "website", locale: locale === "fr" ? "fr_FR" : "en_US", siteName: profile.artistName },
  };
}

const themeScript = (fallback: string) =>
  `try{var t=localStorage.getItem("theme");document.documentElement.dataset.theme=(t==="light"||t==="dark")?t:${JSON.stringify(fallback)}}catch(e){}`;

export default async function SiteLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const { profile, socials, availability, site, pricing } = await getSiteData();
  const v = await getVisitorPricing(site.currency);
  const market = { market: v.market, currency: v.currency, source: v.source }; // the country itself is not sent to the browser
  const t = getDict(locale);
  return (
    <html lang={locale} data-theme={site.defaultTheme} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript(site.defaultTheme) }} />
      </head>
      <body className="noise">
        <SiteProvider value={{ locale, t, data: { profile, socials, availability, site, pricing, market } }}>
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
