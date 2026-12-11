import type { Metadata } from "next";
import "@fontsource-variable/inter-tight";
import "../../globals.css";
import { AdminProviders } from "@/components/admin/ui";
import { getAdminLang } from "@/lib/admin/i18n-server";

export const metadata: Metadata = { title: "Dashboard · Valōs Niaina", robots: { index: false, follow: false } };

const themeScript = `try{var t=localStorage.getItem("theme");document.documentElement.dataset.theme=t==="light"?"light":"dark"}catch(e){}`;

export default async function AdminRoot({ children }: { children: React.ReactNode }) {
  const lang = await getAdminLang();
  return (
    <html lang={lang} data-theme="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="admin min-h-screen">
        <AdminProviders lang={lang}>{children}</AdminProviders>
      </body>
    </html>
  );
}
