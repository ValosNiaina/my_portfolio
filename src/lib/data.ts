import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db, hasDb, schema as s } from "@/db";
import {
  catalog, defaultAvailability, defaultProfile, defaultSite, defaultSocials, defaultStats, defaultToolkit,
  type Availability, type Profile, type SiteSettings, type Socials, type Stat, type ToolGroup,
} from "@/content/defaults";

export const SETTING_DEFAULTS = {
  profile: defaultProfile,
  socials: defaultSocials,
  availability: defaultAvailability,
  stats: defaultStats,
  toolkit: defaultToolkit,
  site: defaultSite,
} as const;
export type SettingKey = keyof typeof SETTING_DEFAULTS;
type SettingType = { profile: Profile; socials: Socials; availability: Availability; stats: Stat[]; toolkit: ToolGroup[]; site: SiteSettings };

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
  const [profile, socials, availability, stats, toolkit, site] = await Promise.all([
    getSetting("profile"), getSetting("socials"), getSetting("availability"),
    getSetting("stats"), getSetting("toolkit"), getSetting("site"),
  ]);
  return { profile, socials, availability, stats, toolkit, site };
}
export type SiteData = Awaited<ReturnType<typeof getSiteData>>;

/* ── Services ── */

export type ServiceRow = typeof s.services.$inferSelect;
export type SubRow = typeof s.serviceSubcategories.$inferSelect;
export type CategoryRow = typeof s.serviceCategories.$inferSelect;
export type CatalogView = (CategoryRow & { subs: (SubRow & { services: ServiceRow[] })[]; loose: ServiceRow[] })[];

function fallbackCatalog(): CatalogView {
  let sid = 1, subId = 1;
  return catalog.map((c, ci) => {
    const catId = ci + 1;
    const mk = (it: [string, string], i: number, subcategoryId: number | null): ServiceRow => ({
      id: sid++, categoryId: catId, subcategoryId, sort: i, nameEn: it[0], nameFr: it[1], descriptionEn: "", descriptionFr: "",
      price: null, priceMode: "quote", deliveryEn: "", deliveryFr: "", active: true,
    });
    return {
      id: catId, slug: c.slug, sort: ci, titleEn: c.en, titleFr: c.fr, summaryEn: c.sEn, summaryFr: c.sFr, active: true,
      subs: c.subs.map((sub, i) => {
        const id = subId++;
        return { id, categoryId: catId, sort: i, titleEn: sub.en, titleFr: sub.fr, descriptionEn: sub.dEn, descriptionFr: sub.dFr,
          services: sub.items.map((it, j) => mk(it, j, id)) };
      }),
      loose: c.items.map((it, j) => mk(it, 100 + j, null)),
    };
  });
}

/** Categories → subcategories → services. Public callers get active items only. */
export async function getCatalog(opts: { includeInactive?: boolean } = {}): Promise<CatalogView> {
  if (!hasDb()) return fallbackCatalog();
  const d = db();
  const [cats, subs, svcs] = await Promise.all([
    d.select().from(s.serviceCategories).orderBy(asc(s.serviceCategories.sort), asc(s.serviceCategories.id)),
    d.select().from(s.serviceSubcategories).orderBy(asc(s.serviceSubcategories.sort), asc(s.serviceSubcategories.id)),
    d.select().from(s.services).orderBy(asc(s.services.sort), asc(s.services.id)),
  ]);
  const ok = (x: { active: boolean }) => opts.includeInactive || x.active;
  return cats.filter(ok).map((c) => ({
    ...c,
    subs: subs.filter((x) => x.categoryId === c.id).map((sub) => ({
      ...sub, services: svcs.filter((v) => v.subcategoryId === sub.id && ok(v)),
    })),
    loose: svcs.filter((v) => v.categoryId === c.id && v.subcategoryId === null && ok(v)),
  }));
}

/* ── Projects ── */

export type ProjectRow = typeof s.projects.$inferSelect;
export type ImageRow = typeof s.projectImages.$inferSelect;
export type ProjectView = ProjectRow & { images: ImageRow[]; categorySlug: string | null };

export async function getPublishedProjects(): Promise<ProjectView[]> {
  if (!hasDb()) return [];
  const d = db();
  const [rows, imgs, cats] = await Promise.all([
    d.select().from(s.projects).where(eq(s.projects.status, "published")).orderBy(asc(s.projects.sort), asc(s.projects.id)),
    d.select().from(s.projectImages).orderBy(asc(s.projectImages.sort), asc(s.projectImages.id)),
    d.select({ id: s.serviceCategories.id, slug: s.serviceCategories.slug }).from(s.serviceCategories),
  ]);
  return rows.map((p) => ({
    ...p,
    images: imgs.filter((i) => i.projectId === p.id),
    categorySlug: cats.find((c) => c.id === p.categoryId)?.slug ?? null,
  }));
}

export async function getPublishedProject(slug: string) {
  if (!hasDb()) return null;
  const all = await getPublishedProjects();
  const i = all.findIndex((p) => p.slug === slug);
  if (i < 0) return null;
  return { project: all[i], next: all.length > 1 ? all[(i + 1) % all.length] : null };
}

/* ── Testimonials ── */

export async function getPublishedTestimonials() {
  if (!hasDb()) return [];
  return db().select().from(s.testimonials)
    .where(and(eq(s.testimonials.published, true)))
    .orderBy(asc(s.testimonials.sort), asc(s.testimonials.id));
}
