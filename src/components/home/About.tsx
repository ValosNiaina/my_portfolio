"use client";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { site } from "@/content/site";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHead } from "@/components/ui/Section";
import { ease } from "@/lib/motion";

export function About() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["-12%", "12%"]);
  return (
    <section className="section wrap" id="about">
      <SectionHead label="About me">
        <RevealText lines={["I design brands", "and build the web", "they live on."]} className="h2" />
      </SectionHead>
      <div className="grid gap-12 md:grid-cols-12 md:gap-8">
        <motion.div
          ref={ref}
          className="md:col-span-5 md:col-start-1 aspect-[4/5] overflow-hidden bg-[var(--bg-2)]"
          initial={{ clipPath: "inset(100% 0 0 0)" }}
          whileInView={{ clipPath: "inset(0% 0 0 0)" }}
          viewport={{ once: true, margin: "0px 0px -15% 0px" }}
          transition={{ duration: 1.3, ease }}
        >
          <motion.div style={{ y }} className="h-[124%] -mt-[12%] w-full flex items-center justify-center bg-gradient-to-b from-[#26261f] to-[#141412]">
            <span className="label">Your portrait · /public/images/portrait.jpg</span>
          </motion.div>
        </motion.div>
        <div className="md:col-span-6 md:col-start-7 flex flex-col justify-end gap-6">
          {site.about.paragraphs.map((p, i) => (
            <Reveal key={i} delay={i * 0.1}>
              <p className={i === 0 ? "lead" : "text-[var(--muted)]"}>{p}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
