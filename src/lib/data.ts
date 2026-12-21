import "server-only";
import { SAMPLE_PROJECTS, sampleCategorySlug } from "@/content/samples";
import { and, asc, eq } from "drizzle-orm";
import { db, hasDb, schema as s } from "@/db";
import { getPromotions, getVisitorPricing, pricingFor, quoteService, type Market, type PriceQuote } from "@/lib/pricing";
import { toUsd } from "@/lib/fx-core";
import { DEFAULT_CATEGORIES, type PublicCategory } from "@/lib/project-categories-core";
import {
  catalog, suggestedFields, defaultAvailability, defaultBrandsDisplay, defaultNotifications, defaultPricing, defaultProfile, defaultSite, defaultQuoteSettings, defaultBooking, defaultReminders, defaultDownloads, defaultFx, defaultFxState, defaultSeo, defaultSocials, defaultStats, defaultToolkit,
  type Availability, type BrandsDisplay, type NotificationSettings, type PricingDisplay, type Profile, type QuoteSettings, type BookingSettings, type ReminderSettings, type DownloadSettings, type FxSettings, type FxState, type SeoSettings, type SiteSettings, type Socials, type Stat, type ToolGroup,
} from "@/content/defaults";

export const SETTING_DEFAULTS = {
  profile: defaultProfile,
  socials: defaultSocials,
  availability: defaultAvailability,
  stats: defaultStats,
  toolkit: defaultToolkit,
  site: defaultSite,
  brands: defaultBrandsDisplay,
  pricing: defaultPricing,
  notifications: defaultNotifications,
  seo: defaultSeo,
  quotes: defaultQuoteSettings,
  booking: defaultBooking,
  reminders: defaultReminders,
  downloads: defaultDownloads,
  fx: defaultFx,
  fx_state: defaultFxState,
} as const;
export type SettingKey = keyof typeof SETTING_DEFAULTS;
type SettingType = { profile: Profile; socials: Socials; availability: Availability; stats: Stat[]; toolkit: ToolGroup[]; site: SiteSettings; brands: BrandsDisplay; pricing: PricingDisplay; notifications: NotificationSettings; seo: SeoSettings; quotes: QuoteSettings; booking: BookingSettings; reminders: ReminderSettings; downloads: DownloadSettings; fx: FxSettings; fx_state: FxState };

/** Read one settings row; falls back to defaults if there is no database or no row yet. */
export async function getSetting<K extends SettingKey>(key: K): Promise<SettingType[K]> {
  const fallback = SETTING_DEFAULTS[key] as SettingType[K];
  if (!hasDb()) return fallback;
  const row = await db().query.settings.findFirst({ where: eq(s.settings.key, key) });
  if (!row) return fallback;
  // shallow-merge objects so new fields added later still get defaults
  if (!Array.isArray(fallback) && typeof fallback === "object")
    return { ...(fallback as object), ...(row.value as object) } as SettingType[K];
  return row.value as SettingType[K];
}

export async function getSiteData() {
  const [profile, socials, availability, stats, toolkit, site, pricing] = await Promise.all([
    getSetting("profile"), getSetting("socials"), getSetting("availability"),
    getSetting("stats"), getSetting("toolkit"), getSetting("site"), getSetting("pricing"),
  ]);
  return { profile, socials, availability, stats, toolkit, site, pricing };
}
export type SiteData = Awaited<ReturnType<typeof getSiteData>>;

/* ── Services ── */

export type ServiceRow = typeof s.services.$inferSelect;
export type SubRow = typeof s.serviceSubcategories.$inferSelect;
export type CategoryRow = typeof s.serviceCategories.$inferSelect;
/**
 * Public rows carry the visitor's price only: `price` is the final price in the
 * visitor's currency (after any promotion), `priceMga` is always null, and
 * `originalPrice` / `promo` describe a running promotion. The dashboard gets
 * the stored rows unchanged.
 */
export type CatalogService = ServiceRow & { originalPrice?: number | null; promo?: PriceQuote["promo"] };
export type CatalogView = (CategoryRow & { subs: (SubRow & { services: CatalogService[] })[]; loose: CatalogService[] })[];

function fallbackCatalog(): CatalogView {
  let sid = 1, subId = 1;
  return catalog.map((c, ci) => {
    const catId = ci + 1;
    const mk = (it: [string, string], i: number, subcategoryId: number | null): ServiceRow => ({
      id: sid++, categoryId: catId, subcategoryId, sort: i, nameEn: it[0], nameFr: it[1], ...suggestedFields(it[0]), priceMga: null, active: true,
    });
    return {
      id: catId, slug: c.slug, sort: ci, titleEn: c.en, titleFr: c.fr, summaryEn: c.sEn, summaryFr: c.sFr, fromPrice: null, fromPriceMga: null, active: true,
      subs: c.subs.map((sub, i) => {
        const id = subId++;
        return { id, categoryId: catId, sort: i, titleEn: sub.en, titleFr: sub.fr, descriptionEn: sub.dEn, descriptionFr: sub.dFr, fromPrice: null, fromPriceMga: null,
          services: sub.items.map((it, j) => mk(it, j, id)) };
      }),
      loose: c.items.map((it, j) => mk(it, 100 + j, null)),
    };
  });
}

/** Categories → subcategories → services. Public callers get active items only. */
/** An amount of money, in any currency the site may use (€, $, £, Ar/MGA, CHF…). */
const MONEY = /(?:[€$£]|\b(?:EUR|USD|GBP|CHF|CAD|MGA|Ar)\b)\s?\d|\d[\d\s.,\u202f\u00a0]*\s?(?:[€$£]|\b(?:EUR|USD|GBP|CHF|CAD|MGA|Ar)\b)/i;

/** When prices are hidden, sentences that state an amount are left out of public descriptions. */
export function dropPrices(text: string, re: RegExp = MONEY) {
  if (!re.test(text)) return text;
  return text.split(/(?<=[.!?])\s+/).filter((sentence) => !re.test(sentence)).join(" ").trim();
}
/** Amounts in another market's currency: a Madagascar visitor never sees euro amounts in texts, and the reverse. */
const OTHER_MONEY: Record<Market, RegExp> = {
  mg: /(?:[€$£]|\b(?:EUR|USD|GBP|CHF|CAD)\b)\s?\d|\d[\d\s.,\u202f\u00a0]*\s?(?:[€$£]|\b(?:EUR|USD|GBP|CHF|CAD)\b)/i,
  intl: /\b(?:MGA|Ar)\b\s?\d|\d[\d\s.,\u202f\u00a0]*\s?\b(?:MGA|Ar)\b/,
};
/** Visitors seeing USD: amounts written in euros or Ariary in texts are left out too (they would not match the prices shown). */
const NOT_USD = /(?:€|\b(?:EUR|MGA|Ar)\b)\s?\d|\d[\d\s.,\u202f\u00a0]*\s?(?:€|\b(?:EUR|MGA|Ar)\b)/i;

/**
 * Service catalogue. The public version (default) leaves out inactive services
 * and gives each service the price of the visitor's market (Madagascar = MGA,
 * elsewhere = site currency), with promotions applied here on the server.
 * When prices are hidden in the dashboard, no price of any market reaches the
 * page, its source or any public response. The dashboard asks for
 * includeInactive and always gets the stored rows.
 */
export async function getCatalog(opts: { includeInactive?: boolean } = {}): Promise<CatalogView> {
  if (!hasDb()) return fallbackCatalog();
  const d = db();
  const admin = !!opts.includeInactive;
  const [cats, subs, rawSvcs, pricing, promos, visitor] = await Promise.all([
    d.select().from(s.serviceCategories).orderBy(asc(s.serviceCategories.sort), asc(s.serviceCategories.id)),
    d.select().from(s.serviceSubcategories).orderBy(asc(s.serviceSubcategories.sort), asc(s.serviceSubcategories.id)),
    d.select().from(s.services).orderBy(asc(s.services.sort), asc(s.services.id)),
    admin ? null : getSetting("pricing"),
    admin ? [] : getPromotions(),
    admin ? null : getSetting("site").then((site) => getVisitorPricing(site.currency)),
  ]);
  const market = visitor?.market;
  // USD visitors: the EUR result (after any promotion) × rate, rounded to whole dollars
  const rate = visitor?.fx?.rate ?? null;
  const cv = (n: number | null) => (n == null || rate == null ? n : toUsd(n, rate));
  const hidePrices = !admin && !pricingFor(pricing!, visitor!).visible;
  const now = new Date();
  const svcs: CatalogService[] = admin
    ? rawSvcs
    : rawSvcs.map((v) => {
        if (hidePrices)
          return { ...v, price: null, priceMga: null, priceMode: "quote" as const, originalPrice: null, promo: null,
            descriptionEn: dropPrices(v.descriptionEn), descriptionFr: dropPrices(v.descriptionFr) };
        const q = quoteService(v, market!, promos, now);
        const re = rate != null ? NOT_USD : OTHER_MONEY[market!];
        return { ...v, price: cv(q.price), priceMga: null, priceMode: q.priceMode, originalPrice: cv(q.originalPrice), promo: q.promo,
          descriptionEn: dropPrices(v.descriptionEn, re), descriptionFr: dropPrices(v.descriptionFr, re) };
      });
  const ok = (x: { active: boolean }) => admin || x.active;
  const from = (x: { fromPrice: number | null; fromPriceMga: number | null }) =>
    admin ? {} : { fromPrice: hidePrices ? null : market === "mg" ? x.fromPriceMga : cv(x.fromPrice), fromPriceMga: null };
  const textRe = admin ? null : hidePrices ? MONEY : rate != null ? NOT_USD : OTHER_MONEY[market!];
  const clean = <T extends Record<string, unknown>>(row: T, keys: (keyof T)[]) =>
    textRe ? { ...row, ...Object.fromEntries(keys.map((k) => [k, dropPrices(String(row[k] ?? ""), textRe)])) } : row;
  return cats.filter(ok).map((c) => ({
    ...clean(c, ["summaryEn", "summaryFr"]), ...from(c),
    subs: subs.filter((x) => x.categoryId === c.id).map((sub) => ({
      ...clean(sub, ["descriptionEn", "descriptionFr"]), ...from(sub), services: svcs.filter((v) => v.subcategoryId === sub.id && ok(v)),
    })),
    loose: svcs.filter((v) => v.categoryId === c.id && v.subcategoryId === null && ok(v)),
  }));
}

/* ── Projects ── */

export type ProjectRow = typeof s.projects.$inferSelect;
export type ImageRow = typeof s.projectImages.$inferSelect;
export type ProjectView = ProjectRow & { images: ImageRow[]; categorySlug: string | null; category: PublicCategory | null };

/** Sample projects as views, used when no database is configured (static demo). */
function sampleViews(): ProjectView[] {
  const now = new Date(0);
  return SAMPLE_PROJECTS.map((p, i) => {
    const { images, discipline: _d, ...rest } = p; // eslint-disable-line @typescript-eslint/no-unused-vars
    const id = i + 1;
    return {
      ...rest, id, status: "published", sort: i, categoryId: null, links: [], isSample: true, caseStudy: { en: {}, fr: {}, results: [] }, seo: {},
      createdAt: now, updatedAt: now, categorySlug: sampleCategorySlug(p.discipline),
      projectCategoryId: DEFAULT_CATEGORIES.find((c) => c.slug === p.discipline)?.id ?? null,
      category: DEFAULT_CATEGORIES.find((c) => c.slug === p.discipline) ?? null,
      images: images.map(([file, w, h, altEn, altFr], k) => ({
        id: id * 100 + k, projectId: id, url: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/samples/${file}.webp`,
        key: `samples/${file}.webp`, width: w, height: h, altEn, altFr, sort: k,
      })),
    };
  });
}

export async function getPublishedProjects(): Promise<ProjectView[]> {
  if (!hasDb()) return sampleViews();
  const d = db();
  const [rows, imgs, cats, pcats] = await Promise.all([
    d.select().from(s.projects).where(eq(s.projects.status, "published")).orderBy(asc(s.projects.sort), asc(s.projects.id)),
    d.select().from(s.projectImages).orderBy(asc(s.projectImages.sort), asc(s.projectImages.id)),
    d.select({ id: s.serviceCategories.id, slug: s.serviceCategories.slug }).from(s.serviceCategories),
    getProjectCategories(),
  ]);
  return rows.map((p) => ({
    ...p,
    images: imgs.filter((i) => i.projectId === p.id),
    categorySlug: cats.find((c) => c.id === p.categoryId)?.slug ?? null,
    category: pcats.find((c) => c.id === p.projectCategoryId) ?? null,
  }));
}

/** Every portfolio category in display order (published or not). The Work filters keep the published ones. */
export async function getProjectCategories(): Promise<PublicCategory[]> {
  if (!hasDb()) return DEFAULT_CATEGORIES;
  const rows = await db().select().from(s.projectCategories).orderBy(asc(s.projectCategories.sort), asc(s.projectCategories.id));
  return rows.map((c) => ({
    id: c.id, slug: c.slug, nameEn: c.nameEn, nameFr: c.nameFr, descriptionEn: c.descriptionEn, descriptionFr: c.descriptionFr, icon: c.icon, published: c.published,
  }));
}

export async function getPublishedProject(slug: string) {
  const all = await getPublishedProjects();
  const i = all.findIndex((p) => p.slug === slug);
  if (i < 0) return null;
  const j = (i + 1) % all.length;
  return { project: all[i], n: i + 1, next: all.length > 1 ? all[j] : null, nextN: j + 1 };
}

/* ── Testimonials ── */

export async function getPublishedTestimonials() {
  if (!hasDb()) return [];
  return db().select().from(s.testimonials)
    .where(and(eq(s.testimonials.published, true)))
    .orderBy(asc(s.testimonials.sort), asc(s.testimonials.id));
}

/* ── FAQ ── */

export async function getPublishedFaqs(opts: { homeOnly?: boolean } = {}) {
  if (!hasDb()) return [];
  return db().select().from(s.faqs)
    .where(opts.homeOnly ? and(eq(s.faqs.published, true), eq(s.faqs.onHome, true)) : eq(s.faqs.published, true))
    .orderBy(asc(s.faqs.sort), asc(s.faqs.id));
}

/* ── Trusted brands ── */

/** Published brands that have a logo, in the chosen order. Empty without a database. */
export async function getPublishedBrands() {
  if (!hasDb()) return [];
  const rows = await db().select().from(s.brands)
    .where(eq(s.brands.published, true))
    .orderBy(asc(s.brands.sort), asc(s.brands.id));
  return rows.filter((b) => b.logoUrl);
}
