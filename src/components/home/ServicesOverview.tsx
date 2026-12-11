"use client";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import type { CatalogView } from "@/lib/data";
import { pick } from "@/i18n/config";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { RevealText } from "@/components/ui/RevealText";
import { SectionHead } from "@/components/ui/Section";
import { Price, cheapest, useQuoteText } from "@/components/ui/Price";
import { ease } from "@/lib/motion";

export function ServicesOverview({ catalog }: { catalog: CatalogView }) {
  const { t, locale } = useSite();
  const href = useHref();
  const q = useQuoteText();
  const [open, setOpen] = useState<number | null>(catalog[0]?.id ?? null);
  return (
    <section
      className="section wrap bg-[var(--ink)] text-[var(--bg)] [--line:color-mix(in_srgb,var(--bg)_18%,transparent)] [--muted:color-mix(in_srgb,var(--bg)_62%,transparent)]"
      data-invert
      id="services"
    >
      <SectionHead label={t.services.label}>
        <RevealText lines={t.services.title} className="h2" />
      </SectionHead>
      <ul>
        {catalog.map((c, ci) => {
          const isOpen = open === c.id;
          const all = [...c.subs.flatMap((s) => s.services), ...c.loose];
          // a "from" price set on the category wins; otherwise the cheapest service (after any promotion)
          const min = c.fromPrice != null ? { price: c.fromPrice, priceMode: "from" } : cheapest(all);
          return (
            <li key={c.id} className="rule last:border-b border-[var(--line)]">
              <button
                className="w-full grid grid-cols-12 items-center gap-4 py-8 md:py-10 text-left"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : c.id)}
              >
                <span className="label col-span-2 md:col-span-1">0{ci + 1}</span>
                <span className="h3 col-span-8 md:col-span-7">{pick(locale, c.titleEn, c.titleFr)}</span>
                <span className="hidden md:block col-span-3 label">
                  {min ? <Price s={{ ...min, priceMode: "from" }} size="sm" showEnd={false} className="!text-[13px] !items-start [&_*]:!justify-start" /> : q.quote}
                </span>
                <motion.span className="col-span-2 md:col-span-1 justify-self-end text-3xl leading-none" animate={{ rotate: isOpen ? 45 : 0 }} transition={{ duration: 0.5, ease }}>
                  +
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} transition={{ duration: 0.7, ease }} className="overflow-hidden">
                    <div className="grid md:grid-cols-12 gap-8 pb-12">
                      <p className="md:col-span-4 md:col-start-2 text-[var(--muted)]">{pick(locale, c.summaryEn, c.summaryFr)}</p>
                      <div className="md:col-span-6 md:col-start-7 grid gap-6">
                        {c.subs.map((s) => (
                          <div key={s.id}>
                            <p className="font-medium mb-3">{pick(locale, s.titleEn, s.titleFr)}</p>
                            <ul className="flex flex-wrap gap-2">
                              {s.services.map((v) => (
                                <li key={v.id} className="rounded-full border border-[var(--line)] px-4 py-2 text-[14px]">{pick(locale, v.nameEn, v.nameFr)}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                        {c.loose.length > 0 && (
                          <ul className="flex flex-wrap gap-2">
                            {c.loose.map((v) => (
                              <li key={v.id} className="rounded-full border border-[var(--line)] px-4 py-2 text-[14px]">{pick(locale, v.nameEn, v.nameFr)}</li>
                            ))}
                          </ul>
                        )}
                        <Link href={href(`/services#${c.slug}`)} className="label underline underline-offset-4 hover:text-[var(--bg)] w-fit">
                          {t.services.seeAll} →
                        </Link>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
      <div className="mt-14 flex justify-center">
        <Link href={href("/order")} className="btn border-[var(--bg)] text-[var(--bg)]">{t.nav.order} <span aria-hidden>→</span></Link>
      </div>
    </section>
  );
}
