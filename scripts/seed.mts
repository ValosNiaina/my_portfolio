// Inserts the initial content once. Existing rows are never overwritten,
// so it is safe to run again: it only fills what is missing.
import { drizzle } from "drizzle-orm/postgres-js";
import { count, eq } from "drizzle-orm";
import postgres from "postgres";
import * as s from "../src/db/schema";
import {
  catalog, suggestedFields, defaultAvailability, defaultProfile, defaultSite, defaultSocials, defaultStats, defaultToolkit,
} from "../src/content/defaults";
import { SAMPLE_PROJECTS, sampleCategorySlug } from "../src/content/samples";
import { STARTER_TEMPLATES } from "../src/content/email-templates";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) { console.log("[seed] DATABASE_URL not set, skipping."); process.exit(0); }
const client = postgres(url, { max: 1 });
const db = drizzle(client, { schema: s });

const settings = { profile: defaultProfile, socials: defaultSocials, availability: defaultAvailability, stats: defaultStats, toolkit: defaultToolkit, site: defaultSite };
for (const [key, value] of Object.entries(settings)) {
  await db.insert(s.settings).values({ key, value }).onConflictDoNothing();
}

const [{ n }] = await db.select({ n: count() }).from(s.serviceCategories);
if (n === 0) {
  for (const [ci, c] of catalog.entries()) {
    const [cat] = await db.insert(s.serviceCategories).values({
      slug: c.slug, sort: ci, titleEn: c.en, titleFr: c.fr, summaryEn: c.sEn, summaryFr: c.sFr,
    }).returning();
    for (const [si, sub] of c.subs.entries()) {
      const [row] = await db.insert(s.serviceSubcategories).values({
        categoryId: cat.id, sort: si, titleEn: sub.en, titleFr: sub.fr, descriptionEn: sub.dEn, descriptionFr: sub.dFr,
      }).returning();
      if (sub.items.length)
        await db.insert(s.services).values(sub.items.map(([en, fr], i) => ({
          categoryId: cat.id, subcategoryId: row.id, sort: i, nameEn: en, nameFr: fr, ...suggestedFields(en),
        })));
    }
    if (c.items.length)
      await db.insert(s.services).values(c.items.map(([en, fr], i) => ({
        categoryId: cat.id, sort: 100 + i, nameEn: en, nameFr: fr, ...suggestedFields(en),
      })));
  }
  console.log("[seed] services catalogue inserted");
} else console.log("[seed] services already present, left unchanged");

// Suggested prices: filled once into services that still have no price.
// Your own prices are never overwritten, and this runs only one time (settings.prices).
const [pflag] = await db.select().from(s.settings).where(eq(s.settings.key, "prices"));
if (!pflag && process.env.SEED_PRICES !== "0") {
  const rows = await db.select().from(s.services);
  let n2 = 0;
  for (const r of rows) {
    const f = suggestedFields(r.nameEn);
    if (r.price !== null || r.priceMode !== "quote" || f.price === null) continue;
    await db.update(s.services).set({
      price: f.price, priceMode: f.priceMode,
      descriptionEn: r.descriptionEn || f.descriptionEn, descriptionFr: r.descriptionFr || f.descriptionFr,
      deliveryEn: r.deliveryEn || f.deliveryEn, deliveryFr: r.deliveryFr || f.deliveryFr,
    }).where(eq(s.services.id, r.id));
    n2++;
  }
  await db.insert(s.settings).values({ key: "prices", value: { suggested: true } }).onConflictDoNothing();
  console.log(`[seed] suggested prices added to ${n2} services`);
}

// Example projects: added once, on an empty projects table. After you delete them
// they are not added again (remembered in settings.samples). SEED_SAMPLES=0 skips them.
const [flag] = await db.select().from(s.settings).where(eq(s.settings.key, "samples"));
const [{ np }] = await db.select({ np: count() }).from(s.projects);
if (process.env.SEED_SAMPLES !== "0" && !flag && np === 0) {
  const cats = await db.select({ id: s.serviceCategories.id, slug: s.serviceCategories.slug }).from(s.serviceCategories);
  const pcats = await db.select({ id: s.projectCategories.id, slug: s.projectCategories.slug }).from(s.projectCategories);
  for (const [i, p] of SAMPLE_PROJECTS.entries()) {
    const { images, discipline, ...rest } = p;
    const [row] = await db.insert(s.projects).values({
      ...rest, status: "published", sort: i, isSample: true, links: [],
      categoryId: cats.find((c) => c.slug === sampleCategorySlug(discipline))?.id ?? null,
      projectCategoryId: pcats.find((c) => c.slug === discipline)?.id ?? null,
    }).returning();
    await db.insert(s.projectImages).values(images.map(([file, w, h, altEn, altFr], k) => ({
      projectId: row.id, url: `/samples/${file}.webp`, key: `samples/${file}.webp`, width: w, height: h, altEn, altFr, sort: k,
    })));
  }
  await db.insert(s.settings).values({ key: "samples", value: { seeded: true } }).onConflictDoNothing();
  console.log(`[seed] ${SAMPLE_PROJECTS.length} sample projects inserted`);
} else console.log("[seed] sample projects skipped");

// Tools added on request (2026-12-09): appended once to an existing toolkit,
// skipping any the dashboard already lists. Remembered in settings.toolkit_v2.
const [tkFlag] = await db.select().from(s.settings).where(eq(s.settings.key, "toolkit_v2"));
if (!tkFlag) {
  const [tk] = await db.select().from(s.settings).where(eq(s.settings.key, "toolkit"));
  if (tk && Array.isArray(tk.value)) {
    const groups = tk.value as typeof defaultToolkit;
    const add: Record<string, { name: string; icon: string }[]> = {
      Design: [{ name: "Canva", icon: "Cv" }, { name: "Adobe XD", icon: "Xd" }],
      Motion: [{ name: "CapCut", icon: "Cc" }],
      Development: [{ name: "Python", icon: "python" }],
    };
    const have = new Set(groups.flatMap((g) => g.items.map((i) => i.name.toLowerCase())));
    const next = groups.map((g) => ({ ...g, items: [...g.items, ...(add[g.groupEn] ?? []).filter((i) => !have.has(i.name.toLowerCase()))] }));
    await db.update(s.settings).set({ value: next }).where(eq(s.settings.key, "toolkit"));
    console.log("[seed] toolkit updated");
  }
  await db.insert(s.settings).values({ key: "toolkit_v2", value: { done: true } }).onConflictDoNothing();
}
// New "Animation & Illustration" group (2026-12-09), added once (settings.toolkit_v3).
const [tk3] = await db.select().from(s.settings).where(eq(s.settings.key, "toolkit_v3"));
if (!tk3) {
  const [tk] = await db.select().from(s.settings).where(eq(s.settings.key, "toolkit"));
  const group = defaultToolkit.find((g) => g.groupEn === "Animation & Illustration")!;
  if (tk && Array.isArray(tk.value) && !(tk.value as typeof defaultToolkit).some((g) => g.groupEn === group.groupEn)) {
    await db.update(s.settings).set({ value: [...(tk.value as typeof defaultToolkit), group] }).where(eq(s.settings.key, "toolkit"));
    console.log("[seed] toolkit group added");
  }
  await db.insert(s.settings).values({ key: "toolkit_v3", value: { done: true } }).onConflictDoNothing();
}

// "Motion" renamed to "Video Animation" (2026-12-09): video tools added, Framer
// Motion (a code library) moved to Development. Once (settings.toolkit_v4).
const [tk4] = await db.select().from(s.settings).where(eq(s.settings.key, "toolkit_v4"));
if (!tk4) {
  const [tk] = await db.select().from(s.settings).where(eq(s.settings.key, "toolkit"));
  if (tk && Array.isArray(tk.value)) {
    const groups = tk.value as typeof defaultToolkit;
    const video = defaultToolkit.find((g) => g.groupEn === "Video Animation")!;
    const next = groups.map((g) => {
      if (g.groupEn === "Motion") {
        const kept = g.items.filter((i) => i.name !== "Framer Motion");
        const extra = kept.filter((i) => !video.items.some((v) => v.name.toLowerCase() === i.name.toLowerCase()));
        return { ...video, items: [...video.items, ...extra] };
      }
      if (g.groupEn === "Development" && groups.some((x) => x.groupEn === "Motion" && x.items.some((i) => i.name === "Framer Motion")) && !g.items.some((i) => i.name === "Framer Motion"))
        return { ...g, items: [...g.items, { name: "Framer Motion", icon: "framer" }] };
      return g;
    });
    await db.update(s.settings).set({ value: next }).where(eq(s.settings.key, "toolkit"));
    console.log("[seed] toolkit motion group renamed");
  }
  await db.insert(s.settings).values({ key: "toolkit_v4", value: { done: true } }).onConflictDoNothing();
}

// Portrait supplied by Valōs (public/static): set once on an existing profile that
// has no photo yet. Removing it in the dashboard is remembered (settings.photo).
const [photoFlag] = await db.select().from(s.settings).where(eq(s.settings.key, "photo"));
if (!photoFlag) {
  const [prof] = await db.select().from(s.settings).where(eq(s.settings.key, "profile"));
  const v = (prof?.value ?? {}) as { photoUrl?: string | null };
  if (prof && !v.photoUrl) {
    await db.update(s.settings).set({ value: { ...v, photoUrl: "/static/valos-niaina.webp", photoKey: "static/valos-niaina.webp" } }).where(eq(s.settings.key, "profile"));
    console.log("[seed] profile photo set");
  }
  await db.insert(s.settings).values({ key: "photo", value: { seeded: true } }).onConflictDoNothing();
}

// Email templates: the starting set is added once (settings.email_templates); the automatic
// "order_received" template is always present (it can be switched off, not deleted).
const [eflag] = await db.select().from(s.settings).where(eq(s.settings.key, "email_templates"));
if (!eflag) {
  await db.insert(s.emailTemplates).values(STARTER_TEMPLATES).onConflictDoNothing();
  await db.insert(s.settings).values({ key: "email_templates", value: { seeded: true } }).onConflictDoNothing();
  console.log("[seed] starting email templates added");
} else await db.insert(s.emailTemplates).values(STARTER_TEMPLATES.filter((t) => t.key)).onConflictDoNothing();

await client.end();
console.log("[seed] done");
