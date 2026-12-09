import type { Metadata } from "next";
import "@fontsource-variable/inter-tight";
import "../../globals.css";
import { AdminProviders } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Dashboard · Valōs Niaina", robots: { index: false, follow: false } };

const themeScript = `try{var t=localStorage.getItem("theme");document.documentElement.dataset.theme=t==="light"?"light":"dark"}catch(e){}`;

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body className="admin min-h-screen">
        <AdminProviders>{children}</AdminProviders>
      </body>
    </html>
  );
}
