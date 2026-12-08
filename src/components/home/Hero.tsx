"use client";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { site } from "@/content/site";
import { categories } from "@/content/services";
import { RevealText } from "@/components/ui/RevealText";
import { usePreloaderDone } from "@/components/layout/Preloader";
import { easeOut } from "@/lib/motion";

export function Hero() {
  const ready = usePreloaderDone();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "30%"]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const items = categories.map((c) => c.title);

  return (
    <section ref={ref} className="relative min-h-[100svh] flex flex-col justify-end overflow-hidden pt-32">
      <motion.div style={{ y, opacity: fade }} className="wrap pb-10 md:pb-14">
        <motion.p
          className="label mb-6 md:mb-10"
          initial={{ opacity: 0 }}
          animate={ready ? { opacity: 1 } : undefined}
          transition={{ duration: 1, delay: 0.1 }}
        >
          {site.hero.eyebrow} — {site.location}
        </motion.p>
        {ready ? (
          <RevealText as="h1" lines={site.hero.title} className="display" immediate delay={0.05} />
        ) : (
          <h1 className="display opacity-0">{site.hero.title.join(" ")}</h1>
        )}
        <div className="mt-10 md:mt-16 grid gap-8 md:grid-cols-12 items-end">
          <motion.p
            className="lead md:col-span-5 md:col-start-8 text-[var(--muted)]"
            initial={{ opacity: 0, y: 20 }}
            animate={ready ? { opacity: 1, y: 0 } : undefined}
            transition={{ duration: 1, ease: easeOut, delay: 0.6 }}
          >
            {site.hero.intro}
          </motion.p>
          <motion.span
            className="label md:col-span-3 md:row-start-1 flex items-center gap-3"
            initial={{ opacity: 0 }}
            animate={ready ? { opacity: 1 } : undefined}
            transition={{ duration: 1, delay: 0.9 }}
          >
            <span className="relative inline-block h-8 w-[1px] bg-[var(--line)] overflow-hidden">
              <motion.span
                className="absolute inset-x-0 top-0 h-1/2 bg-[var(--ink)]"
                animate={{ y: ["-100%", "200%"] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
              />
            </span>
            Scroll to explore
          </motion.span>
        </div>
      </motion.div>
      <div className="rule py-5 overflow-hidden" aria-hidden>
        <div className="marquee">
          {[0, 1].map((k) => (
            <div key={k} className="flex shrink-0">
              {items.concat(items).map((t, i) => (
                <span key={i} className="h3 px-6 md:px-10 whitespace-nowrap flex items-center gap-6 md:gap-10">
                  {t} <span className="text-[var(--accent)]">✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
