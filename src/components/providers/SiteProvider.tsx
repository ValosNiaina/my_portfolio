"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/dictionaries";
import type { Profile, Socials, Availability, SiteSettings, PricingDisplay } from "@/content/defaults";

export type PublicSite = { profile: Profile; socials: Socials; availability: Availability; site: SiteSettings; pricing: PricingDisplay };
type Ctx = { locale: Locale; t: Dict; data: PublicSite };

const C = createContext<Ctx | null>(null);

export function SiteProvider({ value, children }: { value: Ctx; children: ReactNode }) {
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useSite() {
  const v = useContext(C);
  if (!v) throw new Error("useSite outside SiteProvider");
  return v;
}

/** Prefix an internal path with the current locale. */
export function useHref() {
  const { locale } = useSite();
  return (p: string) => `/${locale}${p === "/" ? "" : p}`;
}
