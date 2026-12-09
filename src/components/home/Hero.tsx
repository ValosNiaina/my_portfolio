"use client";
import { motion, useScroll, useTransform } from "framer-motion";
import Link from "next/link";
import { useRef } from "react";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { usePreloaderDone } from "@/components/layout/Preloader";
import { RotatingHeadline } from "./RotatingHeadline";
import { Magnetic } from "@/components/ui/Magnetic";
import { easeOut } from "@/lib/motion";

export function Hero({ expertise }: { expertise: string[] }) {
  const { t, data } = useSite();
  const href = useHref();
  const ready = usePreloaderDone();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "30%"]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const p = data.profile;
  const fadeIn = (delay: number) => ({
    initial: { opacity: 0, y: 16 },
    animate: ready ? { opacity: 1, y: 0 } : undefined,
    transition: { duration: 1, ease: easeOut, delay },
  });

  return (
    <section ref={ref} className="relative min-h-[100svh] flex flex-col justify-end overflow-hidden pt-28">
      <motion.div style={{ y, opacity: fade }} className="wrap pb-10 md:pb-14">
        <motion.div className="label mb-6 md:mb-10 flex flex-wrap gap-x-6 gap-y-1" {...fadeIn(0.1)}>
          <span>{p.artistName} — {t.hero.eyebrow}</span>
          <span>{p.location}</span>
          <a href={`mailto:${p.email}`} className="hover:text-[var(--ink)] transition-colors break-all">{p.email}</a>
        </motion.div>
        <RotatingHeadline
          phrases={t.hero.headlines}
          start={ready}
          className="font-semibold tracking-[-0.045em] leading-[0.95] text-[clamp(44px,7.4vw,132px)] max-w-[15ch]"
        />
        <div className="mt-10 md:mt-14 grid gap-8 md:grid-cols-12 items-end">
          <motion.div className="md:col-span-4 flex flex-wrap items-center gap-6" {...fadeIn(0.8)}>
            <Magnetic>
              <Link href={href("/order")} className="btn btn-solid">{t.hero.cta} <span aria-hidden>→</span></Link>
            </Magnetic>
            <span className="label flex items-center gap-3" aria-hidden>
              <span className="relative inline-block h-9 w-px overflow-hidden bg-[var(--line)]">
                <motion.span
                  className="absolute inset-x-0 top-0 h-1/2 bg-[var(--ink)]"
                  animate={{ y: ["-100%", "200%"] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                />
              </span>
              {t.hero.scroll}
            </span>
          </motion.div>
          <motion.p className="lead md:col-span-6 md:col-start-7 text-[var(--muted)]" {...fadeIn(0.6)}>
            {t.hero.intro}
          </motion.p>
        </div>
      </motion.div>
      <div className="rule py-5 overflow-hidden" aria-hidden>
        <div className="marquee">
          {[0, 1].map((k) => (
            <div key={k} className="flex shrink-0">
              {expertise.concat(expertise).map((x, i) => (
                <span key={i} className="h3 px-6 md:px-10 whitespace-nowrap flex items-center gap-6 md:gap-10">
                  {x} <span className="accent">✦</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
