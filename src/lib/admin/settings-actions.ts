"use server";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getSetting, SETTING_DEFAULTS, type SettingKey } from "@/lib/data";
import { deleteImage } from "@/lib/storage";
import { refreshAdmin, refreshPublicSite } from "@/lib/revalidate";
import { adminAction, userError } from "./action";
import { auditNote, changesBetween } from "@/lib/audit";
import { eq } from "drizzle-orm";

const LABEL: Record<string, string> = { profile: "Personal information", socials: "Social links", availability: "Availability", stats: "Numbers", toolkit: "Toolkit", site: "Website settings", pricing: "Price visibility", fx: "USD conversion", seo: "SEO settings" };
const AUDIT = { module: "settings", action: "update" } as const;

async function put(key: string, value: unknown) {
  const old = await db().query.settings.findFirst({ where: eq(s.settings.key, key) });
  const asObj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : { value: v });
  auditNote({ entityId: key, target: LABEL[key] ?? key, changes: changesBetween(asObj(old ? old.value : SETTING_DEFAULTS[key as SettingKey]), asObj(value)) });
  await db().insert(s.settings).values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: s.settings.key, set: { value, updatedAt: new Date() } });
  refreshPublicSite();
  refreshAdmin();
}

const optUrl = z.string().trim().max(300).refine((v) => v === "" || /^https:\/\/[^\s]+\.[^\s]+/.test(v), "Enter a full https:// URL, or leave empty.");

export const saveProfile = adminAction(z.object({
  artistName: z.string().trim().min(1, "Required.").max(80),
  fullName: z.string().trim().min(1, "Required.").max(120),
  role: z.object({ en: z.string().trim().max(80), fr: z.string().trim().max(80) }),
  bio: z.object({ en: z.array(z.string().trim().max(3000)).max(6), fr: z.array(z.string().trim().max(3000)).max(6) }),
  location: z.string().trim().max(120),
  email: z.string().trim().email("Enter a valid email."),
  photoUrl: z.string().nullable(),
  photoKey: z.string().nullable(),
}), async (v) => {
  const old = await getSetting("profile");
  if (old.photoKey && old.photoKey !== v.photoKey) await deleteImage(old.photoKey);
  await put("profile", { ...v, bio: { en: v.bio.en.filter(Boolean), fr: v.bio.fr.filter(Boolean) } });
}, AUDIT);

export const saveSocials = adminAction(z.object({
  upwork: optUrl,
  linkedin: optUrl,
  whatsapp: z.string().trim().max(30).refine((v) => v === "" || /^\+?[\d\s()-]{7,}$/.test(v), "Use international format, e.g. +261 34 00 000 00."),
}), (v) => put("socials", v), AUDIT);

export const saveAvailability = adminAction(z.object({
  status: z.enum(["available", "busy", "unavailable"]),
  month: z.number().int().min(1).max(12).nullable(),
  year: z.number().int().min(2024).max(2100).nullable(),
  messageEn: z.string().trim().max(200),
  messageFr: z.string().trim().max(200),
}), (v) => put("availability", v), AUDIT);

export const saveStats = adminAction(z.array(z.object({
  value: z.number().int().min(0).max(1_000_000),
  prefix: z.string().max(3), suffix: z.string().max(3),
  labelEn: z.string().trim().min(1, "Required.").max(60), labelFr: z.string().trim().min(1, "Required.").max(60),
})).max(8), (v) => put("stats", v), AUDIT);

export const saveToolkit = adminAction(z.array(z.object({
  groupEn: z.string().trim().min(1, "Required.").max(40), groupFr: z.string().trim().min(1, "Required.").max(40),
  items: z.array(z.object({ name: z.string().trim().min(1, "Required.").max(40), icon: z.string().trim().max(400) })).max(24),
})).max(8), (v) => put("toolkit", v), AUDIT);

export const saveSite = adminAction(z.object({
  currency: z.string().trim().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code, e.g. EUR, USD, MGA."),
  siteUrl: z.string().trim().url("Enter the full site URL."),
  defaultTheme: z.enum(["dark", "light"]),
  orderNotifyEmail: z.string().trim().email("Enter a valid email.").or(z.literal("")),
}), (v) => put("site", v), AUDIT);

/** Show or hide every service price on the public website. The prices themselves are never changed. */
export const savePricingVisibility = adminAction(z.object({ visible: z.boolean(), hiddenLabel: z.enum(["quote", "contact"]) }),
  async (v) => put("pricing", { ...(await getSetting("pricing")), visible: v.visible, hiddenLabel: v.hiddenLabel }), AUDIT);

/** Show or hide the Ariary prices: hidden = Madagascar visitors see no price (on quote). The prices stay saved. */
export const saveMgaVisibility = adminAction(z.object({ showMga: z.boolean() }),
  async (v) => put("pricing", { ...(await getSetting("pricing")), showMga: v.showMga }), AUDIT);

/** Switch the automatic USD display on or off. It only reads the EUR prices: no price is ever written here. */
export const saveFxSettings = adminAction(z.object({ usdEnabled: z.boolean() }), (v) => put("fx", { usdEnabled: v.usdEnabled }), AUDIT);

/** Ask the exchange-rate providers for the latest EUR/USD rate now. */
export const refreshFxNow = adminAction(z.object({}), async () => {
  const { refreshRate } = await import("@/lib/fx");
  const r = await refreshRate();
  refreshAdmin();
  if (!r.ok) throw userError("The rate could not be updated. The last good rate is kept.");
  auditNote({ target: "EUR/USD rate", changes: [{ field: "rate", from: null, to: r.state.rate }] });
  refreshPublicSite();
}, { module: "settings", action: "fx_refresh" });

/** Search engines & sharing. Texts are plain text; the share image comes from the upload pipeline. */
export const saveSeo = adminAction(z.object({
  titleEn: z.string().trim().max(70, "Keep the title under 70 characters."),
  titleFr: z.string().trim().max(70, "Keep the title under 70 characters."),
  descriptionEn: z.string().trim().max(200, "Keep the description under 200 characters."),
  descriptionFr: z.string().trim().max(200, "Keep the description under 200 characters."),
  imageUrl: z.string().max(600).nullable(),
  imageKey: z.string().max(300).refine((k) => k.startsWith("seo/") && !k.includes(".."), "Upload the image again.").nullable(),
  imageAltEn: z.string().trim().max(160),
  imageAltFr: z.string().trim().max(160),
  indexing: z.boolean(),
  googleVerification: z.string().trim().max(100).regex(/^[A-Za-z0-9_-]*$/, "Paste only the code from the content=\"…\" part of the Google tag."),
}), async (v) => {
  const old = await getSetting("seo");
  if (old.imageKey && old.imageKey !== v.imageKey) await deleteImage(old.imageKey);
  await put("seo", v);
}, AUDIT);
