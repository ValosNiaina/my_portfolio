"use client";
import { motion } from "framer-motion";
import { site } from "@/content/site";
import { RevealText } from "@/components/ui/RevealText";
import { SectionHead } from "@/components/ui/Section";
import { easeOut } from "@/lib/motion";

export function Toolkit() {
  return (
    <section className="section wrap rule" id="toolkit">
      <SectionHead label="My toolkit">
        <RevealText lines={["Tools I use", "every day"]} className="h2" />
      </SectionHead>
      <div className="grid gap-12 md:grid-cols-3 md:gap-8">
        {site.toolkit.map((g, gi) => (
          <div key={g.group}>
            <p className="label mb-6">{g.group}</p>
            <ul className="flex flex-wrap gap-3">
              {g.items.map((t, i) => (
                <motion.li
                  key={t}
                  className="rounded-full border border-[var(--line)] px-5 py-3 text-[17px] transition-colors duration-300 hover:bg-[var(--accent)] hover:text-[#0d0d0c] hover:border-[var(--accent)]"
                  initial={{ opacity: 0, scale: 0.8 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, ease: easeOut, delay: gi * 0.1 + i * 0.05 }}
                >
                  {t}
                </motion.li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
