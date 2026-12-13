import type { MetadataRoute } from "next";
import { getPublishedProjects, getSetting } from "@/lib/data";
import { bookingOpen } from "@/lib/booking";
import { indexingAllowed, siteBase } from "@/lib/seo";

// read on each request so new projects appear without a redeploy
export const dynamic = "force-dynamic";

const PAGES: { path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }[] = [
  { path: "", priority: 1, changeFrequency: "weekly" },
  { path: "/work", priority: 0.9, changeFrequency: "weekly" },
  { path: "/services", priority: 0.9, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.6, changeFrequency: "yearly" },
  { path: "/order", priority: 0.6, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.2, changeFrequency: "yearly" },
];

/** Every public page in both languages, each entry listing its en/fr/x-default alternates. Sample projects are left out. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!(await indexingAllowed())) return [];
  const [base, projects, booking] = await Promise.all([siteBase(), getPublishedProjects(), getSetting("booking")]);
  const entry = (path: string, extra: Omit<MetadataRoute.Sitemap[number], "url">) =>
    (["en", "fr"] as const).map((l) => ({
      url: `${base}/${l}${path}`,
      ...extra,
      alternates: { languages: { en: `${base}/en${path}`, fr: `${base}/fr${path}`, "x-default": `${base}${path || "/"}` } },
    }));
  return [
    ...PAGES.flatMap((p) => entry(p.path, { changeFrequency: p.changeFrequency, priority: p.priority })),
    ...(bookingOpen(booking) ? entry("/book", { changeFrequency: "weekly", priority: 0.5 }) : []),
    ...projects.filter((p) => !p.isSample).flatMap((p) => entry(`/work/${p.slug}`, { lastModified: p.updatedAt, changeFrequency: "monthly", priority: 0.7 })),
  ];
}
