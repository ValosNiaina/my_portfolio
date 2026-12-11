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

/**
 * Starting prices per service category, each card linking to the order form.
 * When prices are hidden in the dashboard the catalogue arrives without any
 * price, and the cards show the services with "Request a quote" instead.
 */
export function Pricing({ catalog }: { catalog: CatalogView }) {
  const { t, locale, data } = useSite();
  const href = useHref();
  const hidden = !data.pricing.visible;
  const tp = hidden ? { ...t.pricing, ...t.pricing.hidden } : t.pricing;
  const cards = catalog
    .map((c) => {
      const all = [...c.subs.flatMap((s) => s.services), ...c.loose].filter((s) => hidden || (s.price != null && s.priceMode !== "quote"));
      const want = FEATURED[c.slug] ?? [];
      const picked = [...want.map((n) => all.find((s) => s.nameEn === n)).filter(Boolean), ...all].filter((s, i, a) => a.indexOf(s) === i).slice(0, 4);
      return { c, picked: picked as typeof all, min: all.length && !hidden ? Math.min(...all.map((s) => s.price!)) : null, any: all.length > 0 };
    })
    .filter((x) => (hidden ? x.any : x.min !== null));
  if (!cards.length) return null;
  const money = (v: number) => formatMoney(v, data.site.currency, locale);

  return (
    <section className="section wrap" id="pricing">
      <SectionHead label={tp.label}>
        <RevealText lines={tp.title} className="h2" />
      </SectionHead>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ c, picked, min }, i) => (
          <Reveal key={c.id} delay={(i % 3) * 0.08} className="h-full">
            <article className="group flex h-full flex-col rounded-[18px] border border-[var(--line)] p-6 md:p-8 transition-colors duration-500 hover:border-[var(--ink)]">
              <p className="label">0{i + 1}</p>
              <h3 className="mt-3 text-[24px] md:text-[28px] font-medium tracking-[-0.03em] leading-[1.05]">{pick(locale, c.titleEn, c.titleFr)}</h3>
              {min != null ? (
                <p className="mt-6 flex items-baseline gap-2">
                  <span className="text-[13px] text-[var(--muted)]">{t.services.from}</span>
                  <span className="text-[44px] md:text-[52px] font-semibold tracking-[-0.05em] leading-none">{money(min)}</span>
                </p>
              ) : (
                <p className="mt-6 text-[28px] md:text-[32px] font-semibold tracking-[-0.04em] leading-none">{t.services.requestQuote}</p>
              )}
              <ul className="mt-8 grid gap-3 text-[15px]">
                {picked.map((s) => (
                  <li key={s.id} className="flex items-start justify-between gap-4 border-b border-[var(--line)] pb-3">
                    <span>
                      {pick(locale, s.nameEn, s.nameFr)}
                      {pick(locale, s.descriptionEn, s.descriptionFr) && <span className="block text-[13px] text-[var(--muted)]">{pick(locale, s.descriptionEn, s.descriptionFr)}</span>}
                    </span>
                    {s.price != null && s.priceMode !== "quote" && (
                      <span className="shrink-0 font-medium tabular-nums">{s.priceMode === "from" ? `${t.services.from} ` : ""}{money(s.price)}</span>
                    )}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-8 flex flex-wrap gap-3">
                <Link href={href(`/order?category=${c.slug}`)} className="btn btn-solid">{hidden ? t.services.requestQuote : t.services.order} →</Link>
                <Link href={href(`/services#${c.slug}`)} className="btn">{tp.all}</Link>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
      <p className="mt-8 max-w-[70ch] text-[14px] text-[var(--muted)]">{tp.note}</p>
    </section>
  );
}
