import type { Metadata } from "next";
import "@fontsource-variable/inter-tight";
import "@fontsource/instrument-serif/400-italic.css";
import "../globals.css";
import { getSetting } from "@/lib/data";

/** Private client review pages: never indexed, never sent as a referrer, no analytics. */
export const metadata: Metadata = { robots: { index: false, follow: false, nocache: true }, referrer: "no-referrer" };

const themeScript = (fallback: string) =>
  `try{var t=localStorage.getItem("theme");document.documentElement.dataset.theme=(t==="light"||t==="dark")?t:${JSON.stringify(fallback)}}catch(e){}`;

export default async function ReviewRoot({ children }: { children: React.ReactNode }) {
  const site = await getSetting("site");
  return (
    <html lang="en" data-theme={site.defaultTheme} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript(site.defaultTheme) }} /></head>
      <body className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">{children}</body>
    </html>
  );
}
