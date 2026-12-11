import { dateLocale, makeT, type AdminLang } from "@/lib/admin/i18n";

/** Small display helpers shared by the analytics, live, activity and lead pages. */
export const SOURCE_LABEL: Record<string, string> = {
  search: "Search engine", social: "Social media", referral: "Other website", direct: "Direct / unknown", internal: "Inside the site",
};
export const sourceText = (source: string, referrer: string | null, lang: AdminLang = "en") =>
  `${makeT(lang)(SOURCE_LABEL[source] ?? source)}${referrer ? ` · ${referrer}` : ""}`;

export function place(country: string | null, city: string | null, lang: AdminLang = "en") {
  if (!country) return makeT(lang)("Unknown location");
  let name = country;
  let flag = "";
  try {
    name = new Intl.DisplayNames([lang], { type: "region" }).of(country) ?? country;
    flag = String.fromCodePoint(...[...country].map((c) => 127397 + c.charCodeAt(0)));
  } catch {}
  return `${flag} ${city ? `${city}, ` : ""}${name}`.trim();
}

export const pagePath = (p: string) => p.replace(/^\/(en|fr)(?=\/|$)/, "") || "/";
export const lang = (p: string) => (p.match(/^\/(en|fr)(?=\/|$)/)?.[1] ?? "").toUpperCase();

export function duration(ms: number) {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

export const when = (iso: string | Date, l: AdminLang = "en") =>
  new Date(iso).toLocaleString(dateLocale(l), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Indian/Antananarivo" });
