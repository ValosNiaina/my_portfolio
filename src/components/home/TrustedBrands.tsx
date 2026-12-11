"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { useSite } from "@/components/providers/SiteProvider";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHead } from "@/components/ui/Section";
import type { BrandsDisplay } from "@/content/defaults";

export type PublicBrand = {
  id: number; name: string; url: string; descriptionEn: string; descriptionFr: string; altText: string; since: string;
  logoUrl: string; logoWidth: number | null; logoHeight: number | null; invertDark: boolean;
};

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

function Logo({ b, alt, height, className = "" }: { b: PublicBrand; alt: string; height: number; className?: string }) {
  const ratio = b.logoWidth && b.logoHeight ? b.logoWidth / b.logoHeight : 2.5;
  // same visual weight for every logo: equal area, capped height; proportions never change
  const area = height * height * 2.4;
  const h = Math.min(height, Math.sqrt(area / ratio));
  const w = h * ratio;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={b.logoUrl} alt={alt} width={Math.round(w)} height={Math.round(h)}
      style={{ width: Math.round(w), height: "auto", maxWidth: "100%" }}
      className={`brand-logo object-contain ${className}`} data-invert={b.invertDark ? "" : undefined}
      loading="lazy" decoding="async" draggable={false}
    />
  );
}

/** Seamless logo band: the set is repeated to fill the screen, then the whole track is doubled and shifted by half. */
function Marquee({ brands, display, decorative }: { brands: PublicBrand[]; display: BrandsDisplay; decorative: boolean }) {
  const { t, locale } = useSite();
  const tb = t.brands;
  const setRef = useRef<HTMLDivElement>(null);
  const [copies, setCopies] = useState(1);
  const [dur, setDur] = useState(40);
  useLayoutEffect(() => {
    const el = setRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.scrollWidth || 1;
      setCopies(Math.max(1, Math.ceil(window.innerWidth / w)));
      // one loop = one half of the track
      setDur((w * Math.max(1, Math.ceil(window.innerWidth / w))) / display.speed);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [display.speed, brands.length]);

  const item = (b: PublicBrand, key: string, clone: boolean) => {
    const alt = b.altText || fill(tb.logo, { name: b.name });
    const inner = <Logo b={b} alt={clone || decorative ? "" : alt} height={40} className="max-md:scale-[0.8]" />;
    const cls = "brand-item shrink-0 px-8 md:px-12 flex items-center h-16";
    return b.url && !decorative && !clone ? (
      <a key={key} href={b.url} target="_blank" rel="noopener noreferrer" className={cls} aria-label={fill(tb.visit, { name: b.name })}>{inner}</a>
    ) : (
      <span key={key} className={cls} {...(clone ? { "data-clone": "" } : {})}>{inner}</span>
    );
  };
  const set = (half: number) =>
    Array.from({ length: copies }, (_, c) => {
      const clone = half > 0 || c > 0;
      return (
        <div key={`${half}-${c}`} ref={half === 0 && c === 0 ? setRef : undefined} className="brand-set flex items-center shrink-0"
          {...(clone ? { "data-clone": "", "aria-hidden": true } : {})}>
          {brands.map((b) => item(b, `${half}-${c}-${b.id}`, clone))}
        </div>
      );
    });
  return (
    <div
      className="brand-marquee py-6 md:py-8 border-y border-[var(--line)]"
      data-dir={display.direction}
      data-pause={display.pauseOnHover ? "" : undefined}
      data-mobile={display.marqueeOnMobile ? "move" : "static"}
      style={{ ["--brand-dur" as string]: `${Math.max(4, dur).toFixed(2)}s` }}
      aria-hidden={decorative || undefined}
      role={decorative ? undefined : "region"}
      aria-label={decorative ? undefined : tb.band}
      lang={locale}
    >
      <div className="brand-track">{set(0)}{set(1)}</div>
    </div>
  );
}

/**
 * "Trusted brands": only companies published from the dashboard (real
 * collaborations or permission confirmed there). Hidden when there are none.
 */
export function TrustedBrands({ brands, display }: { brands: PublicBrand[]; display: BrandsDisplay }) {
  const { t } = useSite();
  if (brands.length === 0) return null;
  const tb = t.brands;
  return (
    <section className="section rule" id="brands" aria-labelledby="brands-title">
      <div className="wrap">
        <SectionHead label={tb.label}>
          <div id="brands-title"><RevealText lines={tb.title} className="h2" /></div>
          <Reveal delay={0.15}><p className="mt-6 max-w-[520px] text-[17px] text-[var(--muted)]">{tb.sub}</p></Reveal>
        </SectionHead>
      </div>
      <Reveal y={20}>
        <Marquee brands={brands} display={display} decorative={false} />
      </Reveal>
    </section>
  );
}
