import type { Metadata } from "next";
import "@fontsource-variable/inter-tight";
import "../../globals.css";
import { AdminProviders } from "@/components/admin/ui";
import { getAdminLang } from "@/lib/admin/i18n-server";

export const metadata: Metadata = { title: "Dashboard · Valōs Niaina", robots: { index: false, follow: false } };

// Dashboard theme, separate from the public site's: saved choice, else the system setting, else light.
// Runs before the first paint so the page never flashes the wrong theme.
const themeScript = `try{var t=localStorage.getItem("vn-admin-theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t;if(localStorage.getItem("vn-admin-sidebar")==="collapsed")document.documentElement.dataset.sidebar="collapsed"}catch(e){}`;

export default async function AdminRoot({ children }: { children: React.ReactNode }) {
  const lang = await getAdminLang();
  return (
    <html lang={lang} data-theme="light" className="admin" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="min-h-screen">
        <AdminProviders lang={lang}>{children}</AdminProviders>
      </body>
    </html>
  );
}
