"use client";
import { useRef } from "react";
import Link from "next/link";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHead } from "@/components/ui/Section";

export type PublicTestimonial = { id: number; name: string; role: string; textEn: string; textFr: string; photoUrl: string | null };

/**
 * Always shows three cards side by side: the published testimonials first,
 * then "Coming soon" slots, then a "Your project" invitation. No review or
 * client photo is ever invented: empty slots say plainly that they are coming.
 */
export function Testimonials({ items }: { items: PublicTestimonial[] }) {
  const { t, locale } = useSite();
  const href = useHref();
  const ref = useRef<HTMLUListElement>(null);
  const tt = t.testimonials;
  const slots = Math.max(0, 2 - items.length);
  const total = items.length + slots + 1;
  const go = (d: number) => {
    const el = ref.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    el.scrollBy({ left: d * ((card?.offsetWidth ?? 400) + 24), behavior: "smooth" });
  };
  const card = "snap-start shrink-0 w-[85vw] md:w-[calc((100%-48px)/3)] p-8 md:p-10 flex flex-col justify-between gap-12 min-h-[420px] rounded-[6px]";
  return (
    <section className="section rule" id="testimonials">
      <div className="wrap">
        <SectionHead label={tt.label}>
          <div className="flex items-end justify-between gap-6">
            <RevealText lines={tt.title} className="h2" />
            {total > 3 && (
              <div className="hidden md:flex gap-3">
                <button className="btn !h-14 !w-14 !p-0 justify-center" aria-label={tt.prev} onClick={() => go(-1)}>←</button>
                <button className="btn !h-14 !w-14 !p-0 justify-center" aria-label={tt.next} onClick={() => go(1)}>→</button>
              </div>
            )}
          </div>
        </SectionHead>
      </div>
      <Reveal>
        <ul
          ref={ref}
          className="flex gap-6 overflow-x-auto snap-x snap-mandatory px-[var(--pad)] scroll-px-[var(--pad)] pb-4 [scrollbar-width:none]"
          tabIndex={0}
          aria-label={tt.label}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") go(1);
            if (e.key === "ArrowLeft") go(-1);
          }}
        >
          {items.map((x) => {
            const text = (locale === "fr" ? x.textFr : x.textEn) || x.textEn || x.textFr;
            return (
              <li key={x.id} className={`${card} bg-[var(--bg-2)]`}>
                <p className="font-sans italic text-[clamp(15px,1.275vw,21px)] leading-[1.35] tracking-[-0.02em]">“{text}”</p>
                <div className="flex items-center gap-4">
                  {x.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={x.photoUrl} alt="" className="h-12 w-12 rounded-full object-cover" loading="lazy" />
                  ) : (
                    <span className="h-12 w-12 rounded-full border border-[var(--line)] grid place-items-center serif italic text-lg" aria-hidden>{x.name.charAt(0)}</span>
                  )}
                  <div>
                    <p className="font-medium">{x.name}</p>
                    {x.role && <p className="label">{x.role}</p>}
                  </div>
                </div>
              </li>
            );
          })}
          {Array.from({ length: slots }, (_, i) => (
            <li key={`soon-${i}`} className={`${card} bg-[var(--bg-2)]`}>
              <div className="flex flex-col gap-8">
                <span className="self-start inline-flex items-center gap-2 rounded-full border border-current/25 px-3 py-1 text-[12px] font-medium text-[var(--accent-text)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" aria-hidden />
                  {tt.soon}
                </span>
                <p className="font-sans italic text-[clamp(15px,1.275vw,21px)] leading-[1.35] tracking-[-0.02em] text-[var(--muted)]">{tt.soonText}</p>
                <div className="flex flex-col gap-3" aria-hidden>
                  {[92, 78, 54].map((w) => <span key={w} className="h-2 rounded-full bg-current opacity-[0.07]" style={{ width: `${w}%` }} />)}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="h-12 w-12 rounded-full border border-dashed border-current/30 grid place-items-center serif italic text-lg opacity-60" aria-hidden>?</span>
                <div>
                  <p className="font-medium opacity-70">{tt.soonName}</p>
                  <p className="label">{tt.soonRole}</p>
                </div>
              </div>
            </li>
          ))}
          <li className={`${card} border border-[var(--line)]`}>
            <div className="flex flex-col gap-8">
              <p className="label">{tt.yoursLabel}</p>
              <p className="text-[clamp(26px,2.4vw,40px)] font-semibold tracking-[-0.03em] leading-[1.05]">
                {tt.yoursTitle[0]} <span className="serif italic font-normal text-[var(--accent-text)]">{tt.yoursTitle[1]}</span>
              </p>
              <p className="text-[var(--muted)]">{tt.yoursText}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href={href("/order")} className="btn btn-solid">{tt.emptyCta} →</Link>
              <Link href={href("/contact")} className="btn">{tt.yoursContact}</Link>
            </div>
          </li>
        </ul>
      </Reveal>
    </section>
  );
}
