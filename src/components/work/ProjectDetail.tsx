"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import type { BodySection } from "@/lib/body";
import { tuneTo } from "./Tuner";
import { ReactionBar } from "@/components/reactions/Reactions";
import { Gallery, type GalleryLabels } from "./Gallery";

export type DetailImage = { url: string; w: number; h: number; alt: string };
export type DetailProps = {
  id: number;
  n: number;
  title: string;
  summary: string;
  disciplineLabel: string;
  isCase: boolean;
  workHref: string;
  sections: BodySection[];
  images: DetailImage[];
  /** images not placed in the body, shown after it */
  gallery: number[];
  credits: { k: string; v: string }[];
  tools: string[];
  links: { label: string; url: string }[];
  next: { href: string; n: number; title: string; disciplineLabel: string; cover: DetailImage | null } | null;
  reactTitle: string;
  /** measured results of a case study (only what the owner entered) */
  results?: { value: string; label: string; source: string }[];
  labels: { allWork: string; caseStudies: string; caseStudy: string; info: string; credits: string; next: string; contents: string; overview: string; visit: string; work: string; source?: string; gallery: GalleryLabels };
};

/** Results of a case study: big numbers with what they measure and, when given, where they come from. */
function Results({ items, sourceLabel }: { items: NonNullable<DetailProps["results"]>; sourceLabel: string }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2" data-testid="case-results">
      {items.map((r, i) => (
        <In key={i} delay={i * 0.06}>
          <li className="h-full rounded-[18px] border border-[var(--line)] bg-[var(--bg-2)] p-6 md:p-7">
            <p className="text-[clamp(40px,5vw,64px)] font-medium leading-none tracking-[-0.04em] text-[var(--accent-text)]">{r.value}</p>
            {r.label && <p className="mt-3 text-[16px] md:text-[17px] leading-[1.5]">{r.label}</p>}
            {r.source && (
              <p className="mt-3 text-[13px] text-[var(--muted)] break-words">
                {sourceLabel}:{" "}
                {/^https?:\/\//i.test(r.source)
                  ? <a href={r.source} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4 hover:text-[var(--ink)]">{r.source.replace(/^https?:\/\/(www\.)?/i, "").slice(0, 60)}</a>
                  : r.source}
              </p>
            )}
          </li>
        </In>
      ))}
    </ul>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
const ease = [0.22, 1, 0.36, 1] as const;

/** Fades in with a slight rise and blur as it enters the screen. */
function In({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 36, filter: "blur(8px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.9, ease, delay }}
    >
      {children}
    </motion.div>
  );
}

function Picture({ img, className = "", priority = false }: { img: DetailImage; className?: string; priority?: boolean }) {
  return (
    <div className={`overflow-hidden rounded-[16px] bg-[var(--bg-2)] ${className}`} style={{ aspectRatio: `${img.w} / ${img.h}` }}>
      <motion.img
        src={img.url} alt={img.alt} loading={priority ? "eager" : "lazy"}
        className="h-full w-full object-cover"
        initial={{ scale: 1.08 }} whileInView={{ scale: 1 }} viewport={{ once: true }} transition={{ duration: 1.4, ease }}
      />
    </div>
  );
}

function Blocks({ section, images }: { section: BodySection; images: DetailImage[] }) {
  return (
    <>
      {section.blocks.map((b, i) => {
        if (b.type === "p") return <In key={i}><p className="text-[17px] md:text-[19px] leading-[1.6] text-[var(--muted)] max-w-[68ch]">{b.text}</p></In>;
        if (b.type === "ul")
          return (
            <In key={i}>
              <ul className="grid gap-2 text-[16px] md:text-[18px] max-w-[68ch]">
                {b.items.map((x, k) => <li key={k} className="flex gap-3"><span className="mt-[0.7em] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-text)]" />{x}</li>)}
              </ul>
            </In>
          );
        const img = images[b.index];
        return img ? <In key={i}><Picture img={img} /></In> : null;
      })}
    </>
  );
}

function BackBar({ p, section }: { p: DetailProps; section?: string }) {
  return (
    <div className="pointer-events-none fixed left-0 right-0 top-[76px] md:top-[84px] z-[30]">
      <div className="wrap flex items-center gap-4">
        <button
          type="button"
          onClick={() => tuneTo({ href: p.workHref, from: p.n, to: 0, label: p.labels.work })}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_80%,transparent)] px-3.5 py-2 text-[13px] font-medium backdrop-blur hover:border-[var(--ink)] transition-colors"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M7.5 2.5 4 6l3.5 3.5" /></svg>
          {p.isCase ? p.labels.caseStudies : p.labels.allWork}
        </button>
        <span className="text-[22px] font-medium tabular-nums tracking-[-0.02em]">{pad(p.n)}</span>
        <span className="relative h-5 overflow-hidden text-[13px] text-[var(--muted)] hidden sm:block">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={section ?? p.title} className="block" initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={{ duration: 0.25 }}>
              {section ?? p.title}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>
    </div>
  );
}

function NextProject({ p }: { p: DetailProps }) {
  const nx = p.next;
  if (!nx) return null;
  return (
    <section className="wrap mt-24 md:mt-32 border-t border-[var(--line)] pt-10 pb-24">
      <a
        href={nx.href}
        onClick={(e) => { e.preventDefault(); tuneTo({ href: nx.href, from: p.n, to: nx.n, label: nx.title }); }}
        className="group grid gap-8 md:grid-cols-12 items-start"
      >
        <div className="md:col-span-7">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">{p.labels.next} · {pad(nx.n)}{nx.disciplineLabel && ` · ${nx.disciplineLabel}`}</p>
          <p className="mt-3 text-[clamp(40px,6vw,88px)] font-medium leading-[0.95] tracking-[-0.04em]">
            {nx.title} <span className="inline-block transition-transform duration-500 group-hover:translate-x-3">→</span>
          </p>
        </div>
        {nx.cover && (
          <div className="md:col-span-4 md:col-start-9 overflow-hidden rounded-[14px]" style={{ aspectRatio: `${nx.cover.w} / ${nx.cover.h}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={nx.cover.url} alt={nx.cover.alt} className="h-full w-full object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.05]" loading="lazy" />
          </div>
        )}
      </a>
    </section>
  );
}

/* ── Image + info page ─────────────────────────────────────── */

export function ProjectDetail(p: DetailProps) {
  if (p.isCase) return <CaseStudy {...p} />;
  const cover = p.images[0];
  const intro = p.sections.filter((s) => !s.title);
  const titled = p.sections.filter((s) => s.title);
  return (
    <article>
      <BackBar p={p} />
      <section className="wrap pt-40 md:pt-44 grid gap-10 md:grid-cols-12 items-start">
        <div className="md:col-span-7">
          {cover && (
            <motion.div initial={{ opacity: 0, y: 40, filter: "blur(12px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 1, ease }}>
              <Picture img={cover} priority />
            </motion.div>
          )}
        </div>
        <div className="md:col-span-5 md:sticky md:top-40">
          <motion.h1
            className="text-[clamp(40px,5vw,72px)] font-medium leading-[0.95] tracking-[-0.045em]"
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease, delay: 0.1 }}
          >
            {p.title}
          </motion.h1>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease, delay: 0.2 }}>
            {p.disciplineLabel && <span className="mt-5 inline-block rounded-md bg-[var(--bg-2)] px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.1em]">{p.disciplineLabel}</span>}
            <h2 className="mt-10 text-[15px] font-semibold">{p.labels.info}</h2>
            <p className="mt-3 text-[17px] leading-[1.6] text-[var(--muted)]">{p.summary}</p>
            {p.credits.length > 0 && (
              <>
                <h2 className="mt-10 text-[15px] font-semibold">{p.labels.credits}</h2>
                <dl className="mt-3 grid gap-2.5">
                  {p.credits.map((c) => (
                    <div key={c.k} className="flex justify-between gap-6 border-b border-[var(--line)] pb-2.5 text-[15px]">
                      <dt className="text-[var(--muted)]">{c.k}</dt><dd className="text-right font-medium">{c.v}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
            {p.links.length > 0 && (
              <div className="mt-8 flex flex-wrap gap-2">
                {p.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="btn">{l.label || p.labels.visit} ↗</a>)}
              </div>
            )}
            <ReactionBar target={`project:${p.id}`} title={p.reactTitle} className="mt-10 border-t border-[var(--line)] pt-6" />
          </motion.div>
        </div>
      </section>

      {(intro.length > 0 || titled.length > 0 || p.gallery.length > 0) && (
        <section className="wrap mt-20 md:mt-28 grid gap-8 md:gap-10 md:grid-cols-12">
          <div className="md:col-span-10 md:col-start-2 grid gap-8 md:gap-10">
            {[...intro, ...titled].map((s) => (
              <div key={s.id} className="grid gap-6 md:gap-8">
                {s.title && <In><h2 className="text-[clamp(26px,3vw,40px)] font-medium tracking-[-0.03em]">{s.title}</h2></In>}
                <Blocks section={s} images={p.images} />
              </div>
            ))}
          </div>
          {p.gallery.length > 0 && (
            <div className="md:col-span-12">
              <Gallery images={p.gallery.map((i) => p.images[i])} labels={p.labels.gallery} />
            </div>
          )}
        </section>
      )}
      <NextProject p={p} />
    </article>
  );
}

/* ── Case study ─────────────────────────────────────── */

function CaseStudy(p: DetailProps) {
  const titled = p.sections.filter((s) => s.title);
  const intro = p.sections.find((s) => !s.title);
  const [current, setCurrent] = useState(titled[0]?.id ?? "");

  useEffect(() => {
    const els = titled.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (vis[0]) setCurrent(vis[0].target.id);
    }, { rootMargin: "-30% 0px -60% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [titled]);

  const currentTitle = titled.find((s) => s.id === current)?.title ?? undefined;
  const first = titled[0];
  const rest = titled.slice(1);

  return (
    <article>
      <BackBar p={p} section={currentTitle} />
      <div className="wrap pt-40 md:pt-44 grid gap-10 lg:grid-cols-12">
        {/* side menu */}
        <nav aria-label={p.labels.contents} className="hidden lg:block lg:col-span-2">
          <ul className="sticky top-44 grid gap-1">
            {titled.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }}
                  className={`group flex items-center gap-3 py-1 text-[13px] transition-colors ${current === s.id ? "text-[var(--ink)] font-medium" : "text-[var(--muted)] hover:text-[var(--ink)]"}`}
                >
                  <span className={`h-px transition-all duration-500 ${current === s.id ? "w-6 bg-[var(--accent-text)]" : "w-3 bg-[var(--line)] group-hover:w-5"}`} />
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="lg:col-span-9 lg:col-start-4 grid gap-20 md:gap-28">
          <header id={first?.id} className="scroll-mt-44">
            <motion.p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }}>
              {p.labels.caseStudy} · {p.title}
            </motion.p>
            <motion.h1
              className="mt-4 text-[clamp(38px,5vw,68px)] font-medium leading-[1] tracking-[-0.045em] max-w-[18ch]"
              initial={{ opacity: 0, y: 30, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 1, ease, delay: 0.1 }}
            >
              {p.summary}
            </motion.h1>
            <motion.div className="mt-6 grid gap-6" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease, delay: 0.25 }}>
              {intro && <Blocks section={intro} images={p.images} />}
              {first && <Blocks section={{ ...first, blocks: first.blocks.filter((b) => b.type !== "img") }} images={p.images} />}
              {p.tools.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {p.tools.map((t) => <li key={t} className="rounded-full bg-[var(--bg-2)] px-3 py-1.5 text-[12px]">{t}</li>)}
                </ul>
              )}
            </motion.div>
            {(() => {
              const idx = first?.blocks.find((b) => b.type === "img") as { index: number } | undefined;
              const img = p.images[idx ? idx.index : 0];
              return img ? (
                <motion.figure className="mt-14 rounded-[20px] border border-[var(--line)] bg-[var(--bg-2)] p-3 md:p-4" initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.1, ease, delay: 0.35 }}>
                  <figcaption className="mb-3 flex items-center gap-2 px-1 font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--muted)]">
                    <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent-text)] opacity-60" /><span className="relative h-2 w-2 rounded-full bg-[var(--accent-text)]" /></span>
                    {p.title} · {pad(p.n)}
                  </figcaption>
                  <Picture img={img} priority />
                </motion.figure>
              ) : null;
            })()}
          </header>

          {rest.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-44 grid gap-6 md:gap-8">
              <In><h2 className="text-[clamp(28px,3.4vw,46px)] font-medium tracking-[-0.035em] leading-[1.05]">{s.title}</h2></In>
              {s.id === "cs-results" && p.results?.length ? <Results items={p.results} sourceLabel={p.labels.source ?? "Source"} /> : <Blocks section={s} images={p.images} />}
            </section>
          ))}

          {p.gallery.length > 0 && <Gallery images={p.gallery.map((i) => p.images[i])} labels={p.labels.gallery} />}

          {p.credits.length > 0 && (
            <In>
              <dl className="grid gap-2.5 max-w-[560px]">
                <dt className="text-[15px] font-semibold mb-1">{p.labels.credits}</dt>
                {p.credits.map((c) => (
                  <div key={c.k} className="flex justify-between gap-6 border-b border-[var(--line)] pb-2.5 text-[15px]">
                    <span className="text-[var(--muted)]">{c.k}</span><span className="text-right font-medium">{c.v}</span>
                  </div>
                ))}
              </dl>
            </In>
          )}
          <In><ReactionBar target={`project:${p.id}`} title={p.reactTitle} className="max-w-[640px] border-t border-[var(--line)] pt-6" /></In>
        </div>
      </div>
      <NextProject p={p} />
    </article>
  );
}
