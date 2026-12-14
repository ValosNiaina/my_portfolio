"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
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

/**
 * € / Ar switch. The choice goes into a cookie the server reads (and checks),
 * then the page is rendered again with that market's prices. Hidden when
 * prices are hidden and in the static demo (no server there).
 */
export function CurrencySwitch({ className = "" }: { className?: string }) {
  const { t, data } = useSite();
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  if (!data.pricing.visible || process.env.NEXT_PUBLIC_DEMO === "1") return null;
  const intl = data.site.currency;
  const options = [
    { code: intl, cookie: "EUR", label: intl === "EUR" ? "€" : intl, title: intl === "EUR" ? "Euro" : intl },
    // US dollars: EUR prices converted on the server, offered only while a recent rate is available
    ...(data.market.usdAvailable ? [{ code: "USD", cookie: "USD", label: "$", title: "US dollar" }] : []),
    { code: "MGA", cookie: "MGA", label: "Ar", title: "Ariary" },
  ];
  return (
    <div className={`flex items-center gap-1 text-[13px] font-medium ${busy ? "opacity-60" : ""}`} role="group" aria-label={t.header.currency} data-currency={data.market.currency}>
      {options.map((o, i) => {
        const on = data.market.currency === o.code;
        return (
          <span key={o.code} className="flex items-center">
            {i > 0 && <span className="opacity-40 px-1">/</span>}
            <button
              type="button"
              title={o.title}
              aria-pressed={on}
              className={`px-1 py-2 transition-opacity ${on ? "opacity-100" : "opacity-50 hover:opacity-100"} ${className}`}
              onClick={() => {
                if (on) return;
                document.cookie = `vn-cur=${o.cookie};path=/;max-age=31536000;samesite=lax`;
                startTransition(() => router.refresh());
              }}
            >
              {o.label}
            </button>
          </span>
        );
      })}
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

/**
 * The three platforms are always shown. A link that has not been set in the
 * dashboard (Settings → Socials) falls back to the contact page, so no URL or
 * number is ever invented.
 */
export function useSocialLinks() {
  const { data, locale } = useSite();
  const s = data.socials;
  const contact = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/${locale}/contact`;
  const links: { key: string; label: string; href: string; set: boolean; Icon: typeof UpworkIcon }[] = [
    { key: "upwork", label: "Upwork", href: s.upwork || contact, set: !!s.upwork, Icon: UpworkIcon },
    { key: "whatsapp", label: "WhatsApp", href: s.whatsapp ? waLink(s.whatsapp) : contact, set: !!s.whatsapp, Icon: WhatsappIcon },
    { key: "linkedin", label: "LinkedIn", href: s.linkedin || contact, set: !!s.linkedin, Icon: LinkedinIcon },
  ];
  return links;
}

export function SocialIcons({ className = "", size = 40 }: { className?: string; size?: number }) {
  const links = useSocialLinks();
  return (
    <ul className={`flex items-center gap-1 ${className}`}>
      {links.map(({ key, label, href, set, Icon }) => (
        <li key={key}>
          <a href={href} {...(set ? { target: "_blank", rel: "noopener noreferrer" } : {})} aria-label={label} title={label}
            style={{ height: size, width: size }}
            className="group grid place-items-center rounded-full opacity-80 hover:opacity-100 transition-[opacity,transform] duration-300 hover:-translate-y-0.5">
            <Icon />
          </a>
        </li>
      ))}
    </ul>
  );
}
