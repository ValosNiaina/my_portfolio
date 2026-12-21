"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { logoutAction } from "@/lib/admin/auth-actions";
import { setAdminLang } from "@/lib/admin/lang-actions";
import { useLang, useT } from "@/components/admin/ui";
import { Icon, type IconName } from "@/components/admin/icons";
import { NotificationBell, type NotificationSummary } from "@/components/admin/notifications";

type Item = { href: string; label: string; icon: IconName; badge?: "orders" | "notifications" | "reminders" | "clients" | "subscriptions" };
type Group = { id: string; label: string; icon: IconName; items: Item[] };

/**
 * Dashboard menu, by category. Only pages that exist are listed (each once);
 * a new module goes into its category here. Categories of the planned
 * structure appear when their first page is built.
 */
export const NAV: Group[] = [
  { id: "overview", label: "Overview", icon: "home", items: [
    { href: "/admin", label: "Dashboard home", icon: "home" },
    { href: "/admin/notifications", label: "Notifications", icon: "bell", badge: "notifications" },
  ] },
  { id: "portfolio", label: "Portfolio management", icon: "briefcase", items: [
    { href: "/admin/projects", label: "Projects", icon: "folder" },
    { href: "/admin/project-categories", label: "Categories & filters", icon: "filter" },
    { href: "/admin/services", label: "Services & pricing", icon: "tag" },
    { href: "/admin/brands", label: "Trusted by", icon: "award" },
    { href: "/admin/testimonials", label: "Testimonials", icon: "quote" },
    { href: "/admin/faq", label: "FAQ", icon: "help" },
    { href: "/admin/media", label: "Media library", icon: "image" },
    { href: "/admin/downloads", label: "CV & portfolio PDF", icon: "download" },
  ] },
  { id: "business", label: "Business management", icon: "trending", items: [
    { href: "/admin/leads", label: "Leads & prospects", icon: "users" },
    { href: "/admin/orders", label: "Orders", icon: "inbox", badge: "orders" },
    { href: "/admin/booking", label: "Call booking", icon: "calendar" },
    { href: "/admin/quotes", label: "Quotes", icon: "file" },
    { href: "/admin/reminders", label: "Follow-up reminders", icon: "check", badge: "reminders" },
    { href: "/admin/revenue", label: "Revenue", icon: "euro" },
    { href: "/admin/subscriptions", label: "Subscriptions", icon: "repeat", badge: "subscriptions" },
    { href: "/admin/promotions", label: "Promotions", icon: "percent" },
    { href: "/admin/email-templates", label: "Email templates", icon: "mail" },
  ] },
  { id: "clients", label: "Client relations", icon: "users", items: [
    { href: "/admin/client-projects", label: "Client projects", icon: "message", badge: "clients" },
  ] },
  { id: "stats", label: "Statistics & performance", icon: "chart", items: [
    { href: "/admin/analytics", label: "Analytics", icon: "activity" },
    { href: "/admin/live", label: "Live visitors", icon: "radio" },
    { href: "/admin/activity", label: "Visitor activity", icon: "footprints" },
    { href: "/admin/engagement", label: "Reactions", icon: "heart" },
  ] },
  { id: "profile", label: "Profile & personal branding", icon: "user", items: [
    { href: "/admin/profile", label: "Personal information", icon: "user" },
    { href: "/admin/content", label: "Skills, tools & numbers", icon: "tools" },
    { href: "/admin/availability", label: "Availability", icon: "calendar" },
  ] },
  { id: "settings", label: "Settings", icon: "settings", items: [
    { href: "/admin/settings", label: "General settings", icon: "settings" },
    { href: "/admin/seo", label: "SEO settings", icon: "search" },
  ] },
  { id: "system", label: "System & maintenance", icon: "shield", items: [
    { href: "/admin/backups", label: "Backups", icon: "database" },
    { href: "/admin/audit", label: "Activity log", icon: "history" },
  ] },
];

const isActive = (path: string, href: string) => (href === "/admin" ? path === href : path === href || path.startsWith(href + "/"));
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} } };

function useAdminTheme() {
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);
  useEffect(() => setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light"), []);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    store.set("vn-admin-theme", next);
    setTheme(next);
  };
  return { theme, toggle };
}

function ThemeButton({ className = "" }: { className?: string }) {
  const t = useT();
  const { theme, toggle } = useAdminTheme();
  const label = theme === "dark" ? t("Switch to light mode") : t("Switch to dark mode");
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} data-testid="admin-theme"
      className={`grid h-9 w-9 place-items-center rounded-lg border border-[var(--line)] bg-[var(--bg-2)] text-[var(--muted)] transition-colors hover:text-[var(--accent-text)] hover:border-[var(--accent)] ${className}`}>
      <Icon name={theme === "dark" ? "sun" : "moon"} size={17} />
    </button>
  );
}

function LangSwitch() {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  return (
    <div className="flex h-9 items-center rounded-lg border border-[var(--line)] bg-[var(--bg-2)] p-0.5" role="group" aria-label={t("Dashboard language")}>
      {(["en", "fr"] as const).map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={async () => { await setAdminLang(l); router.refresh(); }}
          className={`h-full rounded-md px-2.5 text-[12px] font-semibold transition-colors ${lang === l ? "bg-[var(--soft)] text-[var(--soft-ink)]" : "text-[var(--muted)] hover:text-[var(--ink)]"}`}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

function UserMenu({ email }: { email: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu" aria-label={t("Account")} data-testid="user-menu"
        className="grid h-9 w-9 place-items-center rounded-full bg-[var(--soft)] text-[var(--soft-ink)] text-[14px] font-semibold uppercase ring-1 ring-inset ring-[color-mix(in_srgb,var(--accent)_35%,transparent)]">
        {email.slice(0, 1)}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-11 z-50 w-64 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-1.5 shadow-[var(--shadow-lg)]">
          <p className="px-3 py-2 text-[12px] text-[var(--muted)]">{t("Signed in as")}<span className="block truncate text-[14px] text-[var(--ink)]" title={email}>{email}</span></p>
          <div className="my-1 h-px bg-[var(--line)]" />
          <a role="menuitem" href="/" target="_blank" className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[14px] hover:bg-[var(--bg-3)]"><Icon name="external" size={16} />{t("View site")}</a>
          <Link role="menuitem" href="/admin/settings" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[14px] hover:bg-[var(--bg-3)]"><Icon name="settings" size={16} />{t("Settings")}</Link>
          <form action={logoutAction}>
            <button role="menuitem" className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[14px] text-[var(--danger-text)] hover:bg-[var(--bg-3)]"><Icon name="logout" size={16} />{t("Sign out")}</button>
          </form>
        </div>
      )}
    </div>
  );
}

function Nav({ path, collapsed, counts, onNavigate }: { path: string; collapsed: boolean; counts: Record<NonNullable<Item["badge"]>, number>; onNavigate?: () => void }) {
  const t = useT();
  // open/closed categories are remembered; the category of the current page is always open
  const [closed, setClosed] = useState<string[]>([]);
  // collapsed sidebar: tooltip placed with fixed positioning so the scrolling sidebar doesn't clip it
  const [tip, setTip] = useState<{ text: string; top: number; left: number } | null>(null);
  const showTip = (e: { currentTarget: HTMLElement }, text: string) => {
    if (!collapsed) return;
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ text, top: r.top + r.height / 2, left: r.right + 12 });
  };
  useEffect(() => { try { setClosed(JSON.parse(store.get("vn-admin-nav") ?? "[]")); } catch {} }, []);
  const toggle = (id: string) => {
    const next = closed.includes(id) ? closed.filter((x) => x !== id) : [...closed, id];
    setClosed(next); store.set("vn-admin-nav", JSON.stringify(next));
  };
  return (
    <nav className="flex flex-col gap-1" aria-label={t("Dashboard")} data-testid="admin-nav">
      {NAV.map((g) => {
        const here = g.items.some((i) => isActive(path, i.href));
        const open = collapsed || here || !closed.includes(g.id);
        return (
          <div key={g.id} data-group={g.id}>
            {collapsed ? (
              <div className="mx-3 my-2 h-px bg-[var(--line)] first:hidden" aria-hidden />
            ) : (
              <button type="button" onClick={() => !here && toggle(g.id)} aria-expanded={open} aria-controls={`nav-${g.id}`}
                className={`group flex w-full items-center gap-2 rounded-lg px-3 pt-3 pb-1.5 text-left text-[11.5px] font-semibold uppercase tracking-[0.06em] ${here ? "text-[var(--accent-text)]" : "text-[var(--muted)] hover:text-[var(--ink)]"}`}>
                <Icon name={g.icon} size={14} />
                <span className="flex-1">{t(g.label)}</span>
                {!here && <span className={`transition-transform duration-200 ${open ? "rotate-90" : ""}`}><Icon name="chevron" size={13} /></span>}
              </button>
            )}
            <div id={`nav-${g.id}`} className="admin-nav-group" data-open={open}>
              <div>
                <ul className="grid gap-0.5 pb-1">
                  {g.items.map((n) => {
                    const on = isActive(path, n.href);
                    const badge = n.badge ? counts[n.badge] : 0;
                    return (
                      <li key={n.href} className="relative">
                        <Link href={n.href} onClick={onNavigate}
                          onMouseEnter={(e) => showTip(e, t(n.label) + (badge > 0 ? ` · ${badge}` : ""))} onMouseLeave={() => setTip(null)}
                          onFocus={(e) => showTip(e, t(n.label) + (badge > 0 ? ` · ${badge}` : ""))} onBlur={() => setTip(null)} aria-current={on ? "page" : undefined} aria-label={collapsed ? t(n.label) : undefined} tabIndex={open ? undefined : -1}
                          className={`relative flex items-center gap-3 rounded-lg text-[14.5px] transition-colors ${collapsed ? "h-10 w-10 justify-center mx-auto" : "px-3 py-2"} ${on
                            ? "bg-[var(--soft)] text-[var(--soft-ink)] font-medium"
                            : "text-[var(--ink)] opacity-85 hover:opacity-100 hover:bg-[var(--bg-3)]"}`}>
                          {on && !collapsed && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-full bg-[var(--accent)]" aria-hidden />}
                          <Icon name={n.icon} size={18} className={on ? "text-[var(--accent-text)]" : "text-[var(--muted)]"} />
                          {!collapsed && <span className="flex-1 truncate">{t(n.label)}</span>}
                          {badge > 0 && (collapsed
                            ? <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[var(--accent)]" aria-label={t(n.badge === "reminders" ? "{n} to do" : "{n} new", { n: badge })} />
                            : <span className="rounded-full bg-[var(--accent-strong)] px-2 text-[12px] font-semibold text-[var(--on-accent)]" aria-label={t(n.badge === "reminders" ? "{n} to do" : "{n} new", { n: badge })}>{badge}</span>)}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
        );
      })}
      {collapsed && tip && (
        <span role="tooltip" data-testid="nav-tooltip" style={{ top: tip.top, left: tip.left }}
          className="pointer-events-none fixed z-[100] -translate-y-1/2 whitespace-nowrap rounded-md bg-[var(--ink)] px-2.5 py-1 text-[13px] text-[var(--bg)] shadow-[var(--shadow-lg)]">
          {tip.text}
        </span>
      )}
    </nav>
  );
}

function Brand({ collapsed }: { collapsed: boolean }) {
  const t = useT();
  return (
    <Link href="/admin" className={`flex items-center gap-2.5 ${collapsed ? "justify-center" : "px-2"}`} aria-label={t("Dashboard home")}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--accent-strong)] text-[15px] font-bold text-[var(--on-accent)]">V</span>
      {!collapsed && <span className="leading-tight"><span className="block font-semibold text-[15px]">Valōs Niaina</span><span className="block text-[12px] text-[var(--muted)]">{t("Dashboard")}</span></span>}
    </Link>
  );
}

export function Shell({ email, newOrders, dueReminders = 0, clientUnseen = 0, subRequests = 0, notifications, children }: { email: string; newOrders: number; dueReminders?: number; clientUnseen?: number; subRequests?: number; notifications: NotificationSummary; children: ReactNode }) {
  const path = usePathname();
  const t = useT();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => setCollapsed(document.documentElement.dataset.sidebar === "collapsed"), []);
  useEffect(() => setDrawer(false), [path]);
  useEffect(() => {
    if (!drawer) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [drawer]);
  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.documentElement.dataset.sidebar = next ? "collapsed" : "open";
    store.set("vn-admin-sidebar", next ? "collapsed" : "open");
  };
  const [unread, setUnread] = useState(notifications.unread);
  const counts = { orders: newOrders, notifications: unread, reminders: dueReminders, clients: clientUnseen, subscriptions: subRequests };
  const current = NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label }))).filter((i) => isActive(path, i.href)).sort((a, b) => b.href.length - a.href.length)[0];

  return (
    <div className="min-h-screen lg:flex">
      {/* desktop sidebar */}
      <aside data-testid="admin-sidebar"
        className="admin-sidebar hidden lg:flex flex-col sticky top-0 h-screen shrink-0 border-r border-[var(--line)] bg-[var(--bg-2)] transition-[width] duration-200">
        <div className={`flex h-16 items-center border-b border-[var(--line)] ${collapsed ? "justify-center px-2" : "px-4"}`}><Brand collapsed={collapsed} /></div>
        <div className={`flex-1 overflow-y-auto py-3 ${collapsed ? "px-2" : "px-3"}`}>
          <Nav path={path} collapsed={collapsed} counts={counts} />
        </div>
        <div className={`border-t border-[var(--line)] p-3 ${collapsed ? "flex justify-center" : ""}`}>
          <button type="button" onClick={toggleSidebar} aria-label={collapsed ? t("Expand sidebar") : t("Collapse sidebar")} title={collapsed ? t("Expand sidebar") : t("Collapse sidebar")} data-testid="sidebar-toggle"
            className="flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] text-[var(--muted)] hover:bg-[var(--bg-3)] hover:text-[var(--ink)]">
            <Icon name="panel" size={17} />{!collapsed && t("Collapse sidebar")}
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {/* top bar */}
        <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_85%,transparent)] px-4 backdrop-blur md:px-8">
          <button type="button" onClick={() => setDrawer(true)} aria-label={t("Menu")} aria-expanded={drawer} aria-controls="admin-drawer" data-testid="menu-button"
            className="lg:hidden grid h-9 w-9 place-items-center rounded-lg border border-[var(--line)] bg-[var(--bg-2)]"><Icon name="menu" size={18} /></button>
          <div className="lg:hidden"><Brand collapsed /></div>
          <nav aria-label={t("Breadcrumb")} className="hidden sm:flex min-w-0 items-center gap-1.5 text-[14px]">
            {current && <><span className="text-[var(--muted)] truncate">{t(current.group)}</span><Icon name="chevron" size={13} className="text-[var(--muted)]" /><span className="font-medium truncate">{t(current.label)}</span></>}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <a href="/" target="_blank" className="hidden md:inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] text-[var(--muted)] hover:text-[var(--accent-text)]"><Icon name="external" size={15} />{t("View site")}</a>
            <LangSwitch />
            <ThemeButton />
            <NotificationBell initial={notifications} onUnread={setUnread} />
            <UserMenu email={email} />
          </div>
        </header>
        <main className="w-full max-w-[1240px] p-4 md:p-8 lg:p-10">{children}</main>
      </div>

      {/* mobile drawer */}
      <div className={`lg:hidden fixed inset-0 z-50 ${drawer ? "" : "pointer-events-none"}`} aria-hidden={!drawer}>
        <div className={`absolute inset-0 bg-[rgba(15,23,42,0.5)] transition-opacity duration-200 ${drawer ? "opacity-100" : "opacity-0"}`} onClick={() => setDrawer(false)} />
        <aside id="admin-drawer" role="dialog" aria-modal="true" aria-label={t("Menu")} data-testid="admin-drawer"
          className={`absolute inset-y-0 left-0 flex w-[min(300px,86vw)] flex-col bg-[var(--bg-2)] shadow-[var(--shadow-lg)] transition-transform duration-200 ${drawer ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="flex h-16 items-center justify-between border-b border-[var(--line)] px-4">
            <Brand collapsed={false} />
            <button type="button" onClick={() => setDrawer(false)} aria-label={t("Close")} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-[var(--bg-3)]"><Icon name="close" size={18} /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-3">{drawer && <Nav path={path} collapsed={false} counts={counts} onNavigate={() => setDrawer(false)} />}</div>
          <div className="border-t border-[var(--line)] p-3 text-[13px]">
            <a href="/" target="_blank" className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[var(--muted)] hover:text-[var(--ink)]"><Icon name="external" size={15} />{t("View site")}</a>
          </div>
        </aside>
      </div>
    </div>
  );
}
