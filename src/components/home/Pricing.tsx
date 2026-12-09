"use client";
import Link from "next/link";
import type { CatalogView } from "@/lib/data";
import { pick } from "@/i18n/config";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHead } from "@/components/ui/Section";
import { formatMoney } from "@/lib/format";

/** Services shown first in each pricing card (by English name); others fill in if missing. */
const FEATURED: Record<string, string[]> = {
  branding: ["Logo & brand identity", "Business cards", "Posters (all formats)", "Social media posts (Facebook, Instagram, LinkedIn…)"],
  uiux: ["Website & mobile app interfaces", "Wireframes", "Prototyping", "Design systems"],
  figma: ["Components & variants", "Interactive prototypes", "Developer handoff", "Design systems"],
  web: ["Landing pages", "Website development", "WordPress websites", "React development"],
  animation: ["Logo & graphic element animation", "Motion design", "Promotional videos", "2D cartoons"],
};

/** Starting prices per service category, each card linking to the order form. */
export function Pricing({ catalog }: { catalog: CatalogView }) {
  const { t, locale, data } = useSite();
  const href = useHref();
  const cards = catalog
    .map((c) => {
      const all = [...c.subs.flatMap((s) => s.services), ...c.loose].filter((s) => s.price != null && s.priceMode !== "quote");
      const want = FEATURED[c.slug] ?? [];
      const picked = [...want.map((n) => all.find((s) => s.nameEn === n)).filter(Boolean), ...all].filter((s, i, a) => a.indexOf(s) === i).slice(0, 4);
      return { c, picked: picked as typeof all, min: all.length ? Math.min(...all.map((s) => s.price!)) : null };
    })
    .filter((x) => x.min !== null);
  if (!cards.length) return null;
  const money = (v: number) => formatMoney(v, data.site.currency, locale);

  return (
    <section className="section wrap" id="pricing">
      <SectionHead label={t.pricing.label}>
        <RevealText lines={t.pricing.title} className="h2" />
      </SectionHead>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ c, picked, min }, i) => (
          <Reveal key={c.id} delay={(i % 3) * 0.08} className="h-full">
            <article className="group flex h-full flex-col rounded-[18px] border border-[var(--line)] p-6 md:p-8 transition-colors duration-500 hover:border-[var(--ink)]">
              <p className="label">0{i + 1}</p>
              <h3 className="mt-3 text-[24px] md:text-[28px] font-medium tracking-[-0.03em] leading-[1.05]">{pick(locale, c.titleEn, c.titleFr)}</h3>
              <p className="mt-6 flex items-baseline gap-2">
                <span className="text-[13px] text-[var(--muted)]">{t.services.from}</span>
                <span className="text-[44px] md:text-[52px] font-semibold tracking-[-0.05em] leading-none">{money(min!)}</span>
              </p>
              <ul className="mt-8 grid gap-3 text-[15px]">
                {picked.map((s) => (
                  <li key={s.id} className="flex items-start justify-between gap-4 border-b border-[var(--line)] pb-3">
                    <span>
                      {pick(locale, s.nameEn, s.nameFr)}
                      {pick(locale, s.descriptionEn, s.descriptionFr) && <span className="block text-[13px] text-[var(--muted)]">{pick(locale, s.descriptionEn, s.descriptionFr)}</span>}
                    </span>
                    <span className="shrink-0 font-medium tabular-nums">{s.priceMode === "from" ? `${t.services.from} ` : ""}{money(s.price!)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-8 flex flex-wrap gap-3">
                <Link href={href(`/order?category=${c.slug}`)} className="btn btn-solid">{t.services.order} →</Link>
                <Link href={href(`/services#${c.slug}`)} className="btn">{t.pricing.all}</Link>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
      <p className="mt-8 max-w-[70ch] text-[14px] text-[var(--muted)]">{t.pricing.note}</p>
    </section>
  );
}
