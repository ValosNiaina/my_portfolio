"use client";
import { motion, useScroll } from "framer-motion";
import { useRef } from "react";
import { useSite } from "@/components/providers/SiteProvider";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";

/** Sticky title on the left; a progress line fills as the steps scroll by. */
export function Process() {
  const { t } = useSite();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 70%", "end 60%"] });
  return (
    <section className="section wrap" id="process">
      <div className="grid gap-12 md:grid-cols-12 md:gap-8">
        <div className="md:col-span-5">
          <div className="md:sticky md:top-32">
            <p className="label mb-6">{t.process.label}</p>
            <RevealText lines={t.process.title} className="h2" />
          </div>
        </div>
        <div ref={ref} className="relative md:col-span-6 md:col-start-7 pl-8">
          <span className="absolute left-0 top-0 bottom-0 w-px bg-[var(--line)]" />
          <motion.span className="absolute left-0 top-0 bottom-0 w-px bg-[var(--accent)] origin-top" style={{ scaleY: scrollYProgress }} />
          {t.process.steps.map((s, i) => (
            <Reveal key={s.title} className="py-10 md:py-14 rule first:border-0">
              <p className="label mb-3">0{i + 1}</p>
              <h3 className="h3 mb-3">{s.title}</h3>
              <p className="text-[var(--muted)] max-w-[46ch]">{s.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
