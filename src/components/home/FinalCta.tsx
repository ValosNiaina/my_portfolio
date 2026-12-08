"use client";
import { motion, useScroll, useTransform } from "framer-motion";
import Link from "next/link";
import { useRef } from "react";
import { site } from "@/content/site";
import { Magnetic } from "@/components/ui/Magnetic";
import { RevealText } from "@/components/ui/RevealText";

export function FinalCta() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.85, 1]);
  return (
    <section ref={ref} className="section wrap rule overflow-hidden">
      <motion.div style={{ scale }} className="flex flex-col items-center text-center gap-14">
        <p className="label">Let&apos;s work together</p>
        <RevealText lines={site.cta.heading} className="display" />
        <Magnetic>
          <Link
            href={site.cta.href}
            className="group relative grid place-items-center h-44 w-44 md:h-56 md:w-56 rounded-full bg-[var(--accent)] text-[#0d0d0c] text-lg font-medium overflow-hidden"
          >
            <span className="absolute inset-0 rounded-full bg-[var(--ink)] scale-0 transition-transform duration-500 ease-[cubic-bezier(.76,0,.24,1)] group-hover:scale-100" />
            <span className="relative">{site.cta.button}</span>
          </Link>
        </Magnetic>
      </motion.div>
    </section>
  );
}
