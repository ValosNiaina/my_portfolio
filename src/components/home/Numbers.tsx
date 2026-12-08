import { site } from "@/content/site";
import { Counter } from "@/components/ui/Counter";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHead } from "@/components/ui/Section";

export function Numbers() {
  return (
    <section className="section wrap rule" id="numbers">
      <SectionHead label="By the numbers">
        <RevealText lines={["A few figures", "so far"]} className="h2" />
      </SectionHead>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-y-14">
        {site.numbers.map((n, i) => (
          <Reveal key={n.label} delay={i * 0.08} className="border-l border-[var(--line)] pl-5 md:pl-8">
            <p className="font-semibold tracking-[-0.05em] leading-none text-[clamp(56px,8vw,128px)] tabular-nums">
              <Counter to={n.value} suffix={n.suffix} />
            </p>
            <p className="label mt-4">{n.label}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
