export const locales = ["en", "fr"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const isLocale = (v: string | undefined | null): v is Locale => !!v && (locales as readonly string[]).includes(v);
export const LOCALE_COOKIE = "NEXT_LOCALE";

/** Pick the EN or FR field of a bilingual record, falling back to the other language if empty. */
export function pick(locale: Locale, en: string | null | undefined, fr: string | null | undefined) {
  const a = locale === "fr" ? fr : en;
  const b = locale === "fr" ? en : fr;
  return (a && a.trim()) || b || "";
}
