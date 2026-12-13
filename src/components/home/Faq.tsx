"use client";
import { useId, useState } from "react";
import Link from "next/link";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHead } from "@/components/ui/Section";
import { groupFaqs, type FaqItem } from "@/lib/faq";

/**
 * Accordion of the owner's published questions. Hidden when there are none:
 * no question or answer is ever invented. Buttons with aria-expanded, so it
 * works with Tab / Enter / Space; answers stay in the page for search engines.
 */
export function Faq({ items, more = false }: { items: FaqItem[]; more?: boolean }) {
  const { t } = useSite();
  const href = useHref();
  const [open, setOpen] = useState<number | null>(null);
  const base = useId();
  if (items.length === 0) return null;
  const groups = groupFaqs(items);
  const named = groups.some((g) => g.category);
  return (
    <section className="section rule wrap" id="faq">
      <SectionHead label={t.faq.label}>
        <RevealText lines={t.faq.title} className="h2" />
      </SectionHead>
      <div className="grid gap-14 md:grid-cols-12 md:gap-8">
        <div className="md:col-span-9 md:col-start-4 grid gap-14" data-testid="faq-list">
          {groups.map((g) => (
            <Reveal key={g.category || "-"}>
              {named && <p className="label mb-4">{g.category || t.faq.general}</p>}
              <ul className="border-t border-[var(--line)]">
                {g.items.map((it) => {
                  const isOpen = open === it.id;
                  const id = `${base}-${it.id}`;
                  return (
                    <li key={it.id} className="border-b border-[var(--line)]" data-testid="faq-item">
                      <h3>
                        <button
                          type="button"
                          id={`${id}-q`}
                          aria-expanded={isOpen}
                          aria-controls={`${id}-a`}
                          onClick={() => setOpen(isOpen ? null : it.id)}
                          className="w-full flex items-start justify-between gap-6 py-6 md:py-7 text-left text-[clamp(18px,1.5vw,24px)] font-medium tracking-[-0.01em] focus-visible:outline-2 focus-visible:outline-offset-4"
                        >
                          <span>{it.question}</span>
                          <span aria-hidden className={`mt-1 shrink-0 h-6 w-6 relative transition-transform duration-300 ${isOpen ? "rotate-45 text-[var(--accent-text)]" : ""}`}>
                            <span className="absolute left-0 right-0 top-1/2 h-px bg-current" />
                            <span className="absolute top-0 bottom-0 left-1/2 w-px bg-current" />
                          </span>
                        </button>
                      </h3>
                      <div
                        id={`${id}-a`}
                        role="region"
                        aria-labelledby={`${id}-q`}
                        className={`grid transition-[grid-template-rows] duration-300 ease-out ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
                      >
                        <div className="overflow-hidden" inert={!isOpen}>
                          <p className="pb-7 pr-12 text-[var(--muted)] max-w-[64ch] whitespace-pre-line">{it.answer}</p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Reveal>
          ))}
          <div className="flex flex-wrap gap-3">
            {more && <Link href={`${href("/services")}#faq`} className="btn">{t.faq.all} →</Link>}
            <Link href={href("/contact")} className="btn">{t.faq.ask} →</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
