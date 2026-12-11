"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { logoutAction } from "@/lib/admin/auth-actions";
import { setAdminLang } from "@/lib/admin/lang-actions";
import { useLang, useT } from "@/components/admin/ui";

const NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/analytics", label: "Website Analytics" },
  { href: "/admin/live", label: "Live visitors" },
  { href: "/admin/activity", label: "Visitor activity" },
  { href: "/admin/leads", label: "Potential clients" },
  { href: "/admin/engagement", label: "Reactions" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/projects", label: "Projects" },
  { href: "/admin/services", label: "Services & pricing" },
  { href: "/admin/promotions", label: "Promotions" },
  { href: "/admin/testimonials", label: "Testimonials" },
  { href: "/admin/brands", label: "Trusted brands" },
  { href: "/admin/availability", label: "Availability" },
  { href: "/admin/content", label: "Numbers & toolkit" },
  { href: "/admin/profile", label: "Profile" },
  { href: "/admin/settings", label: "Settings" },
];

export function Shell({ email, newOrders, children }: { email: string; newOrders: number; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const switchLang = async (l: "en" | "fr") => { await setAdminLang(l); router.refresh(); };
  const active = (h: string) => (h === "/admin" ? path === h : path.startsWith(h));
  const nav = (
    <nav className="flex flex-col gap-0.5" aria-label={t("Dashboard")}>
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} onClick={() => setOpen(false)} aria-current={active(n.href) ? "page" : undefined}
          className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-[15px] transition-colors ${active(n.href) ? "bg-[var(--ink)] text-[var(--bg)]" : "hover:bg-[var(--line)]"}`}>
          {t(n.label)}
          {n.href === "/admin/orders" && newOrders > 0 && (
            <span className="rounded-full bg-[var(--accent)] text-[#0d0d0c] text-[12px] font-semibold px-2">{newOrders}</span>
          )}
        </Link>
      ))}
    </nav>
  );
  const foot = (
    <div className="mt-auto pt-6 grid gap-2 text-[13px]">
      <div className="mb-1 flex items-center gap-1" role="group" aria-label={t("Dashboard language")}>
        {(["en", "fr"] as const).map((l) => (
          <button key={l} type="button" aria-pressed={lang === l} onClick={() => switchLang(l)}
            className={`h-7 rounded-md px-2.5 text-[12px] font-semibold ${lang === l ? "bg-[var(--ink)] text-[var(--bg)]" : "border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"}`}>
            {l === "en" ? "EN" : "FR"}
          </button>
        ))}
      </div>
      <a href="/" target="_blank" className="text-[var(--muted)] hover:text-[var(--ink)]">{t("View site")} ↗</a>
      <p className="text-[var(--muted)] truncate" title={email}>{email}</p>
      <form action={logoutAction}><button className="underline underline-offset-4">{t("Sign out")}</button></form>
    </div>
  );
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="hidden lg:flex flex-col sticky top-0 h-screen border-r border-[var(--line)] p-5">
        <Link href="/admin" className="font-semibold text-[17px] mb-8 px-3">Valōs Niaina<span className="block text-[12px] font-normal text-[var(--muted)]">{t("Dashboard")}</span></Link>
        {nav}
        {foot}
      </aside>
      <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between border-b border-[var(--line)] bg-[var(--bg)] px-4 h-14">
        <Link href="/admin" className="font-semibold">{t("Dashboard")}</Link>
        <button onClick={() => setOpen(!open)} aria-expanded={open} className="h-10 px-3 rounded-lg border border-[var(--line)]">{open ? t("Close") : t("Menu")}</button>
      </header>
      {open && <div className="lg:hidden fixed inset-x-0 top-14 bottom-0 z-30 bg-[var(--bg)] p-4 flex flex-col overflow-y-auto">{nav}{foot}</div>}
      <main className="p-4 md:p-8 lg:p-10 max-w-[1200px] w-full">{children}</main>
    </div>
  );
}
