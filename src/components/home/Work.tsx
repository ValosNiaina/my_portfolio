"use client";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import Link from "next/link";
import { useState } from "react";
import { site } from "@/content/site";
import { RevealText } from "@/components/ui/RevealText";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHead } from "@/components/ui/Section";
import { ease } from "@/lib/motion";

type Project = (typeof site.projects)[number];

export function Thumb({ p, className = "" }: { p: Project; className?: string }) {
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: p.color }}>
      {p.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.image} alt={p.title} className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-end p-5 text-[#0d0d0c]">
          <span className="h3">{p.title}</span>
        </div>
      )}
    </div>
  );
}

/** Project list. On desktop a preview card follows the cursor over the rows. */
export function WorkList({ projects = site.projects }: { projects?: readonly Project[] }) {
  const [active, setActive] = useState<number | null>(null);
  const x = useSpring(useMotionValue(0), { stiffness: 150, damping: 20 });
  const y = useSpring(useMotionValue(0), { stiffness: 150, damping: 20 });

  return (
    <div
      className="relative"
      onPointerMove={(e) => {
        x.set(e.clientX);
        y.set(e.clientY);
      }}
      onPointerLeave={() => setActive(null)}
    >
      <ul className="hidden md:block">
        {projects.map((p, i) => (
          <li key={p.slug} className="rule last:border-b border-[var(--line)]">
            <Link
              href={`/work#${p.slug}`}
              className="group grid grid-cols-12 items-center py-10 transition-[padding] duration-500 hover:px-6"
              onPointerEnter={() => setActive(i)}
            >
              <span className="label col-span-1">0{i + 1}</span>
              <span className="h2 col-span-7 transition-opacity duration-500 group-hover:opacity-60">{p.title}</span>
              <span className="col-span-3 text-[var(--muted)]">{p.category}</span>
              <span className="col-span-1 text-right label">{p.year}</span>
            </Link>
          </li>
        ))}
      </ul>

      <motion.div
        className="pointer-events-none fixed left-0 top-0 z-30 hidden md:block"
        style={{ x, y, translateX: "-50%", translateY: "-50%" }}
      >
        <AnimatePresence>
          {active !== null && (
            <motion.div
              key="card"
              className="w-[380px] h-[260px] overflow-hidden"
              initial={{ scale: 0, rotate: -6 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, rotate: 6 }}
              transition={{ duration: 0.45, ease }}
            >
              <motion.div
                className="h-full"
                animate={{ y: `-${active * 100}%` }}
                transition={{ duration: 0.6, ease }}
              >
                {projects.map((p) => <Thumb key={p.slug} p={p} className="h-full w-full" />)}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <div className="grid gap-12 md:hidden">
        {projects.map((p, i) => (
          <Reveal key={p.slug}>
            <Link href={`/work#${p.slug}`} className="block">
              <Thumb p={p} className="aspect-[4/3] w-full" />
              <div className="mt-4 flex justify-between gap-4">
                <span className="h3">{p.title}</span>
                <span className="label pt-2">0{i + 1}</span>
              </div>
              <p className="text-[var(--muted)]">{p.category} · {p.year}</p>
            </Link>
          </Reveal>
        ))}
      </div>
    </div>
  );
}

export function Work() {
  return (
    <section className="section wrap" id="work">
      <SectionHead label="Selected work">
        <RevealText lines={["Recent projects", "I'm proud of"]} className="h2" />
      </SectionHead>
      <WorkList />
      <Reveal className="mt-14 flex justify-center">
        <Link href="/work" className="btn">All work <span aria-hidden>→</span></Link>
      </Reveal>
    </section>
  );
}
