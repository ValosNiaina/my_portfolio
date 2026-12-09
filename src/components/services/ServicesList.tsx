"use client";
import Link from "next/link";
import type { CatalogView, ServiceRow } from "@/lib/data";
import { pick } from "@/i18n/config";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { Reveal } from "@/components/ui/Reveal";
import { Accent } from "@/components/ui/Accent";
import { priceLabel } from "@/lib/format";

function Row({ s }: { s: ServiceRow }) {
  const { t, locale, data } = useSite();
  const href = useHref();
  const quote = s.price == null || s.priceMode === "quote";
  const desc = pick(locale, s.descriptionEn, s.descriptionFr);
  const delivery = pick(locale, s.deliveryEn, s.deliveryFr);
  return (
    <li className="rule">
      <div className="grid grid-cols-[1fr_auto] md:grid-cols-12 gap-x-6 gap-y-3 py-6 items-center">
        <div className="md:col-span-6">
          <h4 className="text-[19px] md:text-[22px] font-medium tracking-[-0.02em]">{pick(locale, s.nameEn, s.nameFr)}</h4>
          {(desc || delivery) && (
            <p className="text-[var(--muted)] text-[15px]">{[desc, delivery && `${t.services.delivery}: ${delivery}`].filter(Boolean).join(" · ")}</p>
          )}
        </div>
        <p className={`md:col-span-3 md:text-right whitespace-nowrap tabular-nums ${quote ? "text-[var(--muted)] text-[16px]" : "text-[20px] md:text-[24px] font-medium"}`}>
          {priceLabel(s, data.site.currency, locale, t.services)}
        </p>
        <div className="col-span-2 md:col-span-3 md:justify-self-end">
          <Link href={href(`/order?service=${s.id}`)} className="btn !h-12 !px-5 !text-[15px]">
            {quote ? t.services.requestQuote : t.services.order} <span aria-hidden>→</span>
          </Link>
        </div>
      </div>
    </li>
  );
}

export function ServicesList({ catalog }: { catalog: CatalogView }) {
  const { locale } = useSite();
  return (
    <>
      <nav className="wrap sticky top-0 z-20 py-4 bg-[var(--bg)]/90 backdrop-blur flex gap-2 overflow-x-auto [scrollbar-width:none]">
        {catalog.map((c, i) => (
          <a key={c.id} href={`#${c.slug}`} className="shrink-0 rounded-full border border-[var(--line)] px-4 py-2 text-[14px] hover:border-[var(--ink)] transition-colors">
            0{i + 1} {pick(locale, c.titleEn, c.titleFr)}
          </a>
        ))}
      </nav>
      {catalog.map((c, i) => (
        <section key={c.id} id={c.slug} className="wrap py-20 md:py-28 scroll-mt-20">
          <div className="grid gap-6 md:grid-cols-12 mb-10 md:mb-16">
            <p className="label md:col-span-3 pt-3">0{i + 1}</p>
            <div className="md:col-span-9">
              <Reveal><h2 className="h2"><Accent text={pick(locale, c.titleEn, c.titleFr)} /></h2></Reveal>
              <p className="text-[var(--muted)] mt-6 max-w-[52ch]">{pick(locale, c.summaryEn, c.summaryFr)}</p>
            </div>
          </div>
          <div className="md:ml-[25%] grid gap-14">
            {c.subs.filter((s) => s.services.length).map((sub) => (
              <div key={sub.id}>
                <Reveal>
                  <h3 className="h3 mb-2">{pick(locale, sub.titleEn, sub.titleFr)}</h3>
                  <p className="text-[var(--muted)] mb-6">{pick(locale, sub.descriptionEn, sub.descriptionFr)}</p>
                </Reveal>
                <ul>{sub.services.map((s) => <Row key={s.id} s={s} />)}</ul>
              </div>
            ))}
            {c.loose.length > 0 && <ul>{c.loose.map((s) => <Row key={s.id} s={s} />)}</ul>}
          </div>
        </section>
      ))}
    </>
  );
}
