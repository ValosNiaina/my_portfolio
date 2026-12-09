// Inserts the initial content once. Existing rows are never overwritten,
// so it is safe to run again: it only fills what is missing.
import { drizzle } from "drizzle-orm/postgres-js";
import { count } from "drizzle-orm";
import postgres from "postgres";
import * as s from "../src/db/schema";
import {
  catalog, defaultAvailability, defaultProfile, defaultSite, defaultSocials, defaultStats, defaultToolkit,
} from "../src/content/defaults";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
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
          categoryId: cat.id, subcategoryId: row.id, sort: i, nameEn: en, nameFr: fr, priceMode: "quote" as const,
        })));
    }
    if (c.items.length)
      await db.insert(s.services).values(c.items.map(([en, fr], i) => ({
        categoryId: cat.id, sort: 100 + i, nameEn: en, nameFr: fr, priceMode: "quote" as const,
      })));
  }
  console.log("[seed] services catalogue inserted");
} else console.log("[seed] services already present, left unchanged");

await client.end();
console.log("[seed] done");
