"use client";
import { useRef } from "react";
import { site } from "@/content/site";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHead } from "@/components/ui/Section";

export function Testimonials() {
  const ref = useRef<HTMLUListElement>(null);
  const go = (d: number) => {
    const el = ref.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    el.scrollBy({ left: d * ((card?.offsetWidth ?? 400) + 24), behavior: "smooth" });
  };
  return (
    <section className="section rule" id="testimonials">
      <div className="wrap">
        <SectionHead label="Testimonials">
          <div className="flex items-end justify-between gap-6">
            <RevealText lines={["Kind words", "from clients"]} className="h2" />
            <div className="hidden md:flex gap-3">
              <button className="btn !h-14 !w-14 !p-0 justify-center" aria-label="Previous" onClick={() => go(-1)}>←</button>
              <button className="btn !h-14 !w-14 !p-0 justify-center" aria-label="Next" onClick={() => go(1)}>→</button>
            </div>
          </div>
        </SectionHead>
      </div>
      <Reveal>
        <ul
          ref={ref}
          className="flex gap-6 overflow-x-auto snap-x snap-mandatory px-[var(--pad)] pb-4 [scrollbar-width:none]"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") go(1);
            if (e.key === "ArrowLeft") go(-1);
          }}
        >
          {site.testimonials.map((t, i) => (
            <li key={i} className="snap-start shrink-0 w-[85vw] md:w-[46vw] lg:w-[38vw] bg-[var(--bg-2)] p-8 md:p-12 flex flex-col justify-between gap-16 min-h-[360px]">
              <p className="serif text-[clamp(26px,2.6vw,40px)] leading-[1.15]">“{t.quote}”</p>
              <div>
                <p className="font-medium">{t.name}</p>
                <p className="label">{t.role}</p>
              </div>
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
