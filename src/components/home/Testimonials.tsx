"use client";
import { useRef } from "react";
import { useSite } from "@/components/providers/SiteProvider";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHead } from "@/components/ui/Section";

export type PublicTestimonial = { id: number; name: string; role: string; textEn: string; textFr: string; photoUrl: string | null };

/** Only published testimonials are passed in; the section is hidden when there are none. */
export function Testimonials({ items }: { items: PublicTestimonial[] }) {
  const { t, locale } = useSite();
  const ref = useRef<HTMLUListElement>(null);
  if (!items.length) return null;
  const go = (d: number) => {
    const el = ref.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    el.scrollBy({ left: d * ((card?.offsetWidth ?? 400) + 24), behavior: "smooth" });
  };
  return (
    <section className="section rule" id="testimonials">
      <div className="wrap">
        <SectionHead label={t.testimonials.label}>
          <div className="flex items-end justify-between gap-6">
            <RevealText lines={t.testimonials.title} className="h2" />
            {items.length > 1 && (
              <div className="hidden md:flex gap-3">
                <button className="btn !h-14 !w-14 !p-0 justify-center" aria-label={t.testimonials.prev} onClick={() => go(-1)}>←</button>
                <button className="btn !h-14 !w-14 !p-0 justify-center" aria-label={t.testimonials.next} onClick={() => go(1)}>→</button>
              </div>
            )}
          </div>
        </SectionHead>
      </div>
      <Reveal>
        <ul
          ref={ref}
          className="flex gap-6 overflow-x-auto snap-x snap-mandatory px-[var(--pad)] pb-4 [scrollbar-width:none]"
          tabIndex={0}
          aria-label={t.testimonials.label}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") go(1);
            if (e.key === "ArrowLeft") go(-1);
          }}
        >
          {items.map((x) => {
            const text = (locale === "fr" ? x.textFr : x.textEn) || x.textEn || x.textFr;
            return (
              <li key={x.id} className="snap-start shrink-0 w-[85vw] md:w-[46vw] lg:w-[38vw] bg-[var(--bg-2)] p-8 md:p-12 flex flex-col justify-between gap-16 min-h-[360px]">
                <p className="serif text-[clamp(24px,2.4vw,38px)] leading-[1.18]">“{text}”</p>
                <div className="flex items-center gap-4">
                  {x.photoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={x.photoUrl} alt="" className="h-12 w-12 rounded-full object-cover" loading="lazy" />
                  )}
                  <div>
                    <p className="font-medium">{x.name}</p>
                    {x.role && <p className="label">{x.role}</p>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Reveal>
    </section>
  );
}
