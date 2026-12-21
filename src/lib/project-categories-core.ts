import { DISCIPLINES } from "@/content/samples";
import { DISCIPLINE_LABELS } from "@/i18n/disciplines";

/** A portfolio category as the public site uses it (one Work filter). */
export type PublicCategory = {
  id: number; slug: string; nameEn: string; nameFr: string;
  descriptionEn: string; descriptionFr: string; icon: string; published: boolean;
};

export const CATEGORY_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ICON_MAX = 4;

/** Length in visible characters (an emoji with skin tone or a flag counts as one). */
export function glyphs(s: string) {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment(s: string): Iterable<unknown> } }).Segmenter;
  return Seg ? [...new Seg(undefined, { granularity: "grapheme" }).segment(s)].length : [...s].length;
}

/** While typing: same as slugifyCategory but keeps a trailing dash so "web-" can become "web-design". */
export const typingSlug = (v: string) =>
  v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 40);

export const slugifyCategory = (v: string) =>
  v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

/**
 * The 7 filters that used to be written in the code, in the same order. The database migration
 * creates them once; the static demo (no database) uses them directly. Sample projects carry one of
 * these slugs.
 */
export const DEFAULT_CATEGORIES: PublicCategory[] = DISCIPLINES.map((d, i) => ({
  id: i + 1, slug: d, nameEn: DISCIPLINE_LABELS[d].en, nameFr: DISCIPLINE_LABELS[d].fr,
  descriptionEn: "", descriptionFr: "", icon: "", published: true,
}));

/** Name shown to visitors: only for a published category (a hidden one shows no label). */
export const categoryLabel = (c: PublicCategory | null | undefined, locale: string) =>
  c && c.published ? (locale === "fr" ? c.nameFr || c.nameEn : c.nameEn || c.nameFr) : "";
