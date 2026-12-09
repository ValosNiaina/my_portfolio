"use client";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import { pick } from "@/i18n/config";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { Thumb, projectTitle, type CategoryChip, type ProjectCard } from "@/components/home/Work";
import { easeOut } from "@/lib/motion";

export function WorkGrid({ projects, categories }: { projects: ProjectCard[]; categories: CategoryChip[] }) {
  const { t, locale } = useSite();
  const href = useHref();
  const [cat, setCat] = useState<number | null>(null);
  const used = categories.filter((c) => projects.some((p) => p.categoryId === c.id));
  const list = cat ? projects.filter((p) => p.categoryId === cat) : projects;

  if (!projects.length) return <p className="wrap lead text-[var(--muted)] pb-32">{t.work.empty}</p>;

  return (
    <>
      {used.length > 1 && (
        <div className="wrap flex flex-wrap gap-2 pb-12" role="group" aria-label={t.work.category}>
          {[{ id: null as number | null, label: t.work.allCategories }, ...used.map((c) => ({ id: c.id as number | null, label: pick(locale, c.titleEn, c.titleFr) }))].map((c) => (
            <button
              key={String(c.id)}
              aria-pressed={cat === c.id}
              onClick={() => setCat(c.id)}
              className={`rounded-full border px-5 py-2.5 text-[15px] transition-colors ${cat === c.id ? "bg-[var(--ink)] text-[var(--bg)] border-[var(--ink)]" : "border-[var(--line)] hover:border-[var(--ink)]"}`}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}
      <motion.section layout className="wrap pb-32 grid gap-x-8 gap-y-20 md:grid-cols-2">
        <AnimatePresence mode="popLayout">
          {list.map((p, i) => (
            <motion.article
              key={p.id}
              layout
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.8, ease: easeOut }}
              className={i % 2 ? "md:mt-40" : ""}
            >
              <Link href={href(`/work/${p.slug}`)} className="group block">
                <div className="overflow-hidden">
                  <div className="transition-transform duration-[1.2s] ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.04]">
                    <Thumb p={p} className="aspect-[4/5] w-full" />
                  </div>
                </div>
                <div className="mt-5 flex justify-between gap-4 rule pt-4">
                  <h2 className="h3">{projectTitle(p, locale)}</h2>
                  <span className="label pt-2">{p.year}</span>
                </div>
                <p className="text-[var(--muted)]">{pick(locale, p.categoryEn, p.categoryFr)}</p>
              </Link>
            </motion.article>
          ))}
        </AnimatePresence>
      </motion.section>
    </>
  );
}
