"use client";
import { useSite } from "@/components/providers/SiteProvider";

type Doc = "cv" | "portfolio";

/** CV / portfolio PDFs the owner put online: the visitor's language first, else the other one (labelled). */
export function useDownloads() {
  const { data, locale, t } = useSite();
  const list = data.downloads ?? [];
  return (["cv", "portfolio"] as Doc[]).flatMap((doc) => {
    const own = list.find((d) => d.doc === doc && d.lang === locale);
    const pick = own ?? list.find((d) => d.doc === doc);
    if (!pick) return [];
    const label = t.downloads[doc] + (own ? "" : ` (${t.downloads.inLang[pick.lang]})`);
    return [{ doc, lang: pick.lang, href: `/api/download/${doc}/${pick.lang}`, label }];
  });
}

const Arrow = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14" />
  </svg>
);

/** Download buttons (About section and footer). Renders nothing until a PDF is online. */
export function DownloadLinks({ className = "" }: { className?: string }) {
  const { t } = useSite();
  const items = useDownloads();
  if (!items.length) return null;
  return (
    <ul className={`flex flex-wrap gap-3 ${className}`} aria-label={t.downloads.label} data-testid="downloads">
      {items.map((d) => (
        <li key={d.doc}>
          <a href={d.href} rel="nofollow" hrefLang={d.lang} data-doc={d.doc}
            className="group inline-flex items-center gap-2 h-11 px-5 rounded-full border border-[var(--line)] text-[15px] transition-colors hover:border-[var(--accent-text)] hover:text-[var(--accent-text)]">
            <Arrow />
            <span>{d.label}</span>
            <span className="label !text-[11px] opacity-70">{t.downloads.pdf}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
