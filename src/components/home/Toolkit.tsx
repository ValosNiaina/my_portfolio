"use client";
import { motion } from "framer-motion";
import type { ToolGroup } from "@/content/defaults";
import { useSite } from "@/components/providers/SiteProvider";
import { RevealText } from "@/components/ui/RevealText";
import { SectionHead } from "@/components/ui/Section";
import { Decor } from "@/components/ui/Decor";
import { ToolIcon } from "@/components/ui/ToolIcon";
import { easeOut } from "@/lib/motion";

export function Toolkit({ groups }: { groups: ToolGroup[] }) {
  const { t, locale } = useSite();
  if (!groups.length) return null;
  return (
    <section className="section wrap rule relative isolate" id="toolkit">
      <Decor name="kamvas" />
      <SectionHead label={t.toolkit.label}>
        <RevealText lines={t.toolkit.title} className="h2" />
      </SectionHead>
      {/* 4 groups read best as a 2 × 2 grid, otherwise up to 3 per row */}
      <div className={`grid gap-12 md:gap-x-8 md:gap-y-14 md:grid-cols-2 ${groups.length % 3 === 0 ? "lg:grid-cols-3" : groups.length === 4 ? "" : "lg:grid-cols-3"}`}>
        {groups.map((g, gi) => (
          <div key={g.groupEn + gi}>
            <p className="label mb-6">{locale === "fr" ? g.groupFr : g.groupEn}</p>
            <ul className="grid grid-cols-2 gap-3">
              {g.items.map((x, i) => (
                <motion.li
                  key={x.name}
                  className="group flex items-center gap-4 border border-[var(--line)] px-4 py-4 transition-colors duration-500 hover:border-[var(--accent)]"
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.7, ease: easeOut, delay: gi * 0.1 + i * 0.05 }}
                >
                  <span className="text-[var(--ink)] opacity-80 transition-[color,opacity,transform] duration-500 group-hover:opacity-100 group-hover:text-[var(--accent-text)] group-hover:-rotate-6">
                    <ToolIcon icon={x.icon} name={x.name} className="h-7 w-7" />
                  </span>
                  <span className="text-[16px]">{x.name}</span>
                </motion.li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
