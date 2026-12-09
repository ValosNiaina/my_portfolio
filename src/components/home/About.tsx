"use client";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { useSite } from "@/components/providers/SiteProvider";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHead } from "@/components/ui/Section";
import { ease } from "@/lib/motion";

export function About() {
  const { t, data, locale } = useSite();
  const p = data.profile;
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["-8%", "8%"]);
  const paragraphs = (locale === "fr" ? p.bio.fr : p.bio.en).flatMap((b) => b.split("\n")).filter((x) => x.trim());
  return (
    <section className="section wrap scroll-mt-20" id="about">
      <SectionHead label={t.about.label}>
        <RevealText lines={t.about.title} className="h2" />
      </SectionHead>
      <div className="grid gap-12 md:grid-cols-12 md:gap-8">
        {p.photoUrl && (
          <motion.div
            ref={ref}
            className="md:col-span-5 aspect-[4/5] overflow-hidden bg-[var(--bg-2)]"
            initial={{ clipPath: "inset(100% 0 0 0)" }}
            whileInView={{ clipPath: "inset(0% 0 0 0)" }}
            viewport={{ once: true, margin: "0px 0px -15% 0px" }}
            transition={{ duration: 1.3, ease }}
          >
            { }
            <motion.img
              style={{ y, scale: 1.18 }}
              src={p.photoUrl}
              alt={`${t.about.photoAlt} ${p.artistName}`}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          </motion.div>
        )}
        <div className={`${p.photoUrl ? "md:col-span-6 md:col-start-7" : "md:col-span-8 md:col-start-4"} flex flex-col justify-end gap-6`}>
          {paragraphs.map((para, i) => (
            <Reveal key={i} delay={i * 0.08}>
              <p className={i === 0 ? "lead" : "text-[var(--muted)]"}>{para}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
