"use client";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import { categories, formatPrice } from "@/content/services";
import { RevealText } from "@/components/ui/RevealText";
import { SectionHead } from "@/components/ui/Section";
import { ease } from "@/lib/motion";

export function ServicesOverview() {
  const [open, setOpen] = useState<string | null>(categories[0].id);
  return (
    <section className="section wrap bg-[var(--ink)] text-[#0d0d0c] [--line:rgba(13,13,12,.15)] [--muted:#5d5b56]" id="services">
      <SectionHead label="Services">
        <RevealText lines={["What I can do", "for you"]} className="h2" />
      </SectionHead>
      <ul>
        {categories.map((c) => {
          const isOpen = open === c.id;
          const from = Math.min(...c.services.map((s) => s.price));
          return (
            <li key={c.id} className="rule last:border-b border-[var(--line)]">
              <button
                className="w-full grid grid-cols-12 items-center gap-4 py-8 md:py-10 text-left"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : c.id)}
              >
                <span className="label col-span-2 md:col-span-1">{c.number}</span>
                <span className="h3 col-span-8 md:col-span-7">{c.title}</span>
                <span className="hidden md:block col-span-3 label">from {formatPrice(from)}</span>
                <motion.span
                  className="col-span-2 md:col-span-1 justify-self-end text-3xl leading-none"
                  animate={{ rotate: isOpen ? 45 : 0 }}
                  transition={{ duration: 0.5, ease }}
                >
                  +
                </motion.span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: "auto" }}
                    exit={{ height: 0 }}
                    transition={{ duration: 0.7, ease }}
                    className="overflow-hidden"
                  >
                    <div className="grid md:grid-cols-12 gap-6 pb-10">
                      <p className="md:col-span-4 md:col-start-2 text-[var(--muted)]">{c.summary}</p>
                      <ul className="md:col-span-6 md:col-start-7 flex flex-wrap gap-2">
                        {c.services.map((s) => (
                          <li key={s.id} className="rounded-full border border-[var(--line)] px-4 py-2 text-[15px]">{s.name}</li>
                        ))}
                      </ul>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
      <div className="mt-14 flex justify-center">
        <Link href="/services" className="btn border-[#0d0d0c] text-[#0d0d0c]">See prices & order <span aria-hidden>→</span></Link>
      </div>
    </section>
  );
}
