"use client";
import { motion, useScroll, useTransform } from "framer-motion";
import Link from "next/link";
import { useRef } from "react";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { Magnetic } from "@/components/ui/Magnetic";
import { RevealText } from "@/components/ui/RevealText";
import { Decor } from "@/components/ui/Decor";

export function FinalCta() {
  const { t } = useSite();
  const href = useHref();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.85, 1]);
  return (
    <section ref={ref} className="section wrap rule overflow-hidden relative isolate">
      <Decor name="leaf-monstera" />
      <Decor name="leaf-ovate" />
      <motion.div style={{ scale }} className="flex flex-col items-center text-center gap-14">
        <p className="label">{t.cta.label}</p>
        <RevealText lines={t.cta.title} className="display" />
        <Magnetic>
          {/* Lime circle with near-black text (contrast ≈ 17:1). On hover it fills black with lime text. */}
          <Link
            href={href("/order")}
            className="group relative grid place-items-center h-44 w-44 md:h-56 md:w-56 rounded-full bg-[var(--accent)] text-[#0d0d0c] text-lg md:text-xl font-semibold overflow-hidden"
          >
            <span className="absolute inset-0 rounded-full bg-[#0d0d0c] scale-0 transition-transform duration-500 ease-[cubic-bezier(.76,0,.24,1)] group-hover:scale-100" />
            <span className="relative px-6 transition-colors duration-500 group-hover:text-[var(--accent)]">{t.cta.button}</span>
          </Link>
        </Magnetic>
      </motion.div>
    </section>
  );
}
