import type { MetadataRoute } from "next";
import { indexingAllowed, siteBase } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** Dashboard and API stay out of search engines; preview deployments (or indexing turned off) block everything. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  if (!(await indexingAllowed())) return { rules: { userAgent: "*", disallow: "/" } };
  const base = await siteBase();
  return {
    rules: { userAgent: "*", allow: ["/", "/api/og"], disallow: ["/admin", "/api/", "/review/"] },
    sitemap: `${base}/sitemap.xml`,
  };
}
