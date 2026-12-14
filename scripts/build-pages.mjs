// Static preview for GitHub Pages (no server): public pages only, built from the
// default content in src/content/defaults.ts. The dashboard, API routes and proxy
// need a server, so they are set aside during the export; forms run in demo mode.
import { execSync } from "node:child_process";
import { renameSync, existsSync, writeFileSync, mkdirSync, readFileSync } from "node:fs";

const aside = [
  ["src/app/(admin)", ".pages-stash/admin"],
  ["src/app/(review)", ".pages-stash/review"],
  ["src/app/api", ".pages-stash/api"],
  ["src/proxy.ts", ".pages-stash/proxy.ts"],
  ["src/app/sitemap.ts", ".pages-stash/sitemap.ts"],
  ["src/app/robots.ts", ".pages-stash/robots.ts"],
];
mkdirSync(".pages-stash", { recursive: true });
for (const [a, b] of aside) renameSync(a, b);
const slugPage = "src/app/(site)/[locale]/work/[slug]/page.tsx";
const slugSrc = readFileSync(slugPage, "utf8");
writeFileSync(slugPage, slugSrc
  .replace("export const dynamicParams = true;", "export const dynamicParams = false;")
  .replace("// export { staticParams as generateStaticParams };", "export { staticParams as generateStaticParams };"));
try {
  const env = { ...process.env, PAGES_EXPORT: "1" };
  env.DATABASE_URL = ""; // never read a local database into the public static files (.env.local would otherwise be loaded)
  execSync("next build", { stdio: "inherit", env });
  writeFileSync("out/.nojekyll", "");
  // "/" → preferred language
  writeFileSync("out/index.html", `<!doctype html><meta charset="utf-8"><title>Valōs Niaina</title>
<script>var l=(navigator.language||"").toLowerCase().startsWith("fr")?"fr":"en";try{var s=document.cookie.match(/NEXT_LOCALE=(en|fr)/);if(s)l=s[1]}catch(e){}location.replace("/my_portfolio/"+l+"/")</script>
<noscript><a href="/my_portfolio/en/">English</a> · <a href="/my_portfolio/fr/">Français</a></noscript>`);
} finally {
  writeFileSync(slugPage, slugSrc);
  for (const [a, b] of aside) if (existsSync(b)) renameSync(b, a);
}
