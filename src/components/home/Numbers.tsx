"use client";
import type { Stat } from "@/content/defaults";
import { useSite } from "@/components/providers/SiteProvider";
import { Counter } from "@/components/ui/Counter";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHead } from "@/components/ui/Section";

export function Numbers({ stats }: { stats: Stat[] }) {
  const { t, locale } = useSite();
  if (!stats.length) return null;
  return (
    <section className="section wrap rule" id="numbers">
      <SectionHead label={t.numbers.label}>
        <RevealText lines={t.numbers.title} className="h2" />
      </SectionHead>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-y-14">
        {stats.map((n, i) => (
          <Reveal key={i} delay={i * 0.08} className="border-l border-[var(--line)] pl-5 md:pl-8">
            <p className="font-semibold tracking-[-0.05em] leading-none text-[clamp(56px,8vw,128px)] tabular-nums">
              <Counter to={n.value} prefix={n.prefix} suffix={n.suffix} />
            </p>
            <p className="label mt-4">{locale === "fr" ? n.labelFr : n.labelEn}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
