"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useSite } from "@/components/providers/SiteProvider";
import { LOCALE_COOKIE, locales } from "@/i18n/config";
import { waLink } from "@/lib/format";
import { LinkedinIcon, MoonIcon, SunIcon, UpworkIcon, WhatsappIcon } from "@/components/ui/Icons";

export function LangSwitch({ className = "" }: { className?: string }) {
  const { locale, t } = useSite();
  const path = usePathname() || `/${locale}`;
  const rest = path.replace(/^\/(en|fr)(?=\/|$)/, "");
  return (
    <div className={`flex items-center gap-1 text-[13px] font-medium ${className}`} role="group" aria-label={t.header.language}>
      {locales.map((l, i) => (
        <span key={l} className="flex items-center">
          {i > 0 && <span className="opacity-40 px-1">/</span>}
          <Link
            href={`/${l}${rest}`}
            hrefLang={l}
            aria-current={l === locale ? "true" : undefined}
            className={`uppercase px-1 py-2 transition-opacity ${l === locale ? "opacity-100" : "opacity-50 hover:opacity-100"}`}
            onClick={() => { document.cookie = `${LOCALE_COOKIE}=${l};path=/;max-age=31536000;samesite=lax`; }}
          >
            {l}
          </Link>
        </span>
      ))}
    </div>
  );
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { t } = useSite();
  const [theme, setTheme] = useState<"dark" | "light" | null>(null);
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  }, []);
  const next = theme === "light" ? "dark" : "light";
  return (
    <button
      type="button"
      className={`grid place-items-center h-10 w-10 rounded-full border border-current/30 hover:border-current transition-colors ${className}`}
      aria-label={`${t.header.theme.toggle}: ${next === "light" ? t.header.theme.light : t.header.theme.dark}`}
      title={t.header.theme.toggle}
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem("theme", next); } catch {}
        setTheme(next);
      }}
    >
      {theme === "light" ? <MoonIcon /> : <SunIcon />}
    </button>
  );
}

/** Only links that have been configured in the dashboard are shown. */
export function useSocialLinks() {
  const { data } = useSite();
  const s = data.socials;
  return [
    s.upwork && { key: "upwork", label: "Upwork", href: s.upwork, Icon: UpworkIcon },
    s.whatsapp && { key: "whatsapp", label: "WhatsApp", href: waLink(s.whatsapp), Icon: WhatsappIcon },
    s.linkedin && { key: "linkedin", label: "LinkedIn", href: s.linkedin, Icon: LinkedinIcon },
  ].filter(Boolean) as { key: string; label: string; href: string; Icon: typeof UpworkIcon }[];
}

export function SocialIcons({ className = "" }: { className?: string }) {
  const links = useSocialLinks();
  if (!links.length) return null;
  return (
    <ul className={`flex items-center gap-1 ${className}`}>
      {links.map(({ key, label, href, Icon }) => (
        <li key={key}>
          <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}
            className="grid place-items-center h-10 w-10 opacity-80 hover:opacity-100 transition-opacity">
            <Icon />
          </a>
        </li>
      ))}
    </ul>
  );
}
