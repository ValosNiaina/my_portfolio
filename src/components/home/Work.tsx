"use client";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import { pick, type Locale } from "@/i18n/config";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHead } from "@/components/ui/Section";
import { Decor } from "@/components/ui/Decor";
import { ease } from "@/lib/motion";
import { ReactionSummary } from "@/components/reactions/Reactions";

export type ProjectCard = {
  id: number; slug: string; titleEn: string; titleFr: string; categoryId: number | null;
  categoryEn: string; categoryFr: string; year: string; cover: string | null;
};
export type CategoryChip = { id: number; slug: string; titleEn: string; titleFr: string };

export const projectTitle = (p: ProjectCard, l: Locale) => pick(l, p.titleEn, p.titleFr);

export function Thumb({ p, className = "" }: { p: ProjectCard; className?: string }) {
  const { locale } = useSite();
  return (
    <div className={`relative overflow-hidden bg-[var(--bg-2)] ${className}`}>
      {p.cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.cover} alt={projectTitle(p, locale)} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
      ) : (
        <div className="absolute inset-0 flex items-end p-5"><span className="h3">{projectTitle(p, locale)}</span></div>
      )}
    </div>
  );
}

/** Project list. On desktop a preview card follows the cursor over the rows. */
export function WorkList({ projects }: { projects: ProjectCard[] }) {
  const { locale } = useSite();
  const href = useHref();
  const [active, setActive] = useState<number | null>(null);
  const x = useSpring(useMotionValue(0), { stiffness: 150, damping: 20 });
  const y = useSpring(useMotionValue(0), { stiffness: 150, damping: 20 });

  return (
    <div className="relative" onPointerMove={(e) => { x.set(e.clientX); y.set(e.clientY); }} onPointerLeave={() => setActive(null)}>
      <ul className="hidden md:block">
        {projects.map((p, i) => (
          <li key={p.id} className="rule last:border-b border-[var(--line)]">
            <Link
              href={href(`/work/${p.slug}`)}
              className="group grid grid-cols-12 items-center py-10 transition-[padding] duration-500 hover:px-6"
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(null)}
            >
              <span className="label col-span-1">{String(i + 1).padStart(2, "0")}</span>
              <span className="h2 col-span-7 transition-opacity duration-500 group-hover:opacity-60">{projectTitle(p, locale)}</span>
              <span className="col-span-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--muted)]">{pick(locale, p.categoryEn, p.categoryFr)}<ReactionSummary target={`project:${p.id}`} className="text-[var(--ink)]" /></span>
              <span className="col-span-1 text-right label">{p.year}</span>
            </Link>
          </li>
        ))}
      </ul>

      <motion.div className="pointer-events-none fixed left-0 top-0 z-30 hidden md:block" style={{ x, y, translateX: "-50%", translateY: "-50%" }}>
        <AnimatePresence>
          {active !== null && (
            <motion.div key="card" className="w-[380px] h-[260px] overflow-hidden"
              initial={{ scale: 0, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, rotate: 6 }} transition={{ duration: 0.45, ease }}>
              <motion.div className="h-full" animate={{ y: `-${active * 100}%` }} transition={{ duration: 0.6, ease }}>
                {projects.map((p) => <Thumb key={p.id} p={p} className="h-full w-full" />)}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <div className="grid gap-12 md:hidden">
        {projects.map((p, i) => (
          <Reveal key={p.id}>
            <Link href={href(`/work/${p.slug}`)} className="block">
              <Thumb p={p} className="aspect-[4/3] w-full" />
              <div className="mt-4 flex justify-between gap-4">
                <span className="h3">{projectTitle(p, locale)}</span>
                <span className="label pt-2">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <p className="flex flex-wrap items-center gap-x-3 text-[var(--muted)]">{pick(locale, p.categoryEn, p.categoryFr)}{p.year && ` · ${p.year}`}<ReactionSummary target={`project:${p.id}`} className="text-[var(--ink)]" /></p>
            </Link>
          </Reveal>
        ))}
      </div>
    </div>
  );
}

export function Work({ projects }: { projects: ProjectCard[] }) {
  const { t } = useSite();
  const href = useHref();
  if (!projects.length) return null;
  return (
    <section className="section wrap" id="work">
      {/* the stacking context stays on the title row, so the hover card of the list keeps floating above the page */}
      <div className="relative isolate">
        <Decor name="swatches" />
        <SectionHead label={t.work.label}>
          <RevealText lines={t.work.title} className="h2" />
        </SectionHead>
      </div>
      <WorkList projects={projects.slice(0, 5)} />
      <Reveal className="mt-14 flex justify-center">
        <Link href={href("/work")} className="btn">{t.work.all} <span aria-hidden>→</span></Link>
      </Reveal>
    </section>
  );
}
