import { FR } from "./i18n-fr";

/**
 * Dashboard translations. Texts are written in English in the code and looked up
 * here by their English wording; anything missing simply stays in English.
 * Variables: t("{n} reactions", { n: 3 }).
 */
export type AdminLang = "en" | "fr";
export const ADMIN_LANG_COOKIE = "vn_admin_lang";
export type T = (s: string, vars?: Record<string, string | number>) => string;

export function makeT(lang: AdminLang): T {
  return (s, vars) => {
    let out = lang === "fr" ? FR[s] ?? s : s;
    if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
    return out;
  };
}
export const dateLocale = (lang: AdminLang) => (lang === "fr" ? "fr-FR" : "en-GB");
