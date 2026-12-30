"use client";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { useSite } from "@/components/providers/SiteProvider";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHead } from "@/components/ui/Section";
import { Decor } from "@/components/ui/Decor";
import { ease } from "@/lib/motion";
import { ReactionBar } from "@/components/reactions/Reactions";
import { DownloadLinks } from "@/components/layout/Downloads";

export function About() {
  const { t, data, locale } = useSite();
  const p = data.profile;
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["-8%", "8%"]);
  const paragraphs = (locale === "fr" ? p.bio.fr : p.bio.en).flatMap((b) => b.split("\n")).filter((x) => x.trim());
  return (
    <section className="section wrap scroll-mt-20 relative isolate" id="about">
      <Decor name="plant" />
      <SectionHead label={t.about.label}>
        <RevealText lines={t.about.title} className="h2" />
      </SectionHead>
      <div className="grid gap-12 md:grid-cols-12 md:gap-8">
        <motion.div
          ref={ref}
          className="relative md:col-span-5 aspect-[4/5] overflow-hidden rounded-[6px] bg-[var(--bg-2)]"
          initial={{ clipPath: "inset(100% 0 0 0)" }}
          whileInView={{ clipPath: "inset(0% 0 0 0)" }}
          viewport={{ once: true, margin: "0px 0px -15% 0px" }}
          transition={{ duration: 1.3, ease }}
        >
          {p.photoUrl ? (
            <motion.img
              style={{ y, scale: 1.18 }}
              src={p.photoUrl}
              alt={`${t.about.photoAlt} ${p.artistName}`}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            // Placeholder frame until a portrait is added in the dashboard (Profile → Photo)
            <motion.div style={{ y }} className="absolute inset-[-8%] grid place-items-center" aria-hidden>
              <div className="absolute inset-0 opacity-60 [background:radial-gradient(60%_50%_at_30%_25%,color-mix(in_srgb,var(--accent)_22%,transparent),transparent_70%),radial-gradient(50%_40%_at_75%_80%,color-mix(in_srgb,var(--ink)_10%,transparent),transparent_70%)]" />
              <span className="relative font-serif italic text-[clamp(90px,14vw,200px)] leading-none tracking-[-0.04em] text-[var(--ink)] opacity-80">
                {p.artistName.split(/\s+/).map((w) => w[0]).join("")}
              </span>
            </motion.div>
          )}
          {!p.photoUrl && (
            <span className="absolute left-4 bottom-4 font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">{p.artistName} · {p.location}</span>
          )}
        </motion.div>
        <div className="md:col-span-6 md:col-start-7 flex flex-col justify-end gap-6">
          {paragraphs.map((para, i) => (
            <Reveal key={i} delay={i * 0.08}>
              <p className={i === 0 ? "lead" : "text-[var(--muted)]"}>{para}</p>
            </Reveal>
          ))}
          <DownloadLinks className="mt-2" />
          <Reveal delay={0.1} className="mt-4 border-t border-[var(--line)] pt-6">
            <ReactionBar target="profile" title={t.reactions.profileTitle} />
          </Reveal>
        </div>
      </div>
    </section>
  );
}
