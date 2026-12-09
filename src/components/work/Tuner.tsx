"use client";

import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "framer-motion";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSite } from "@/components/providers/SiteProvider";

/**
 * Transition between the Work page and a project: the page blurs and dims,
 * a number counts to the project's number while a tick ruler slides under a
 * lime marker, then the next page loads and the blur clears.
 */

type Go = { href: string; to: number; from: number; label: string };
const EVENT = "vn:tune";

export function tuneTo(go: Go) {
  window.dispatchEvent(new CustomEvent<Go>(EVENT, { detail: go }));
}
/** True while a tuning transition is on screen (the route template skips its own wipe). */
export const isTuning = () => typeof window !== "undefined" && document.documentElement.dataset.tuning === "1";

const TICK = 14; // px between ticks; one project = 10 ticks

export function Tuner() {
  const router = useRouter();
  const pathname = usePathname();
  const { locale } = useSite();
  const [go, setGo] = useState<Go | null>(null);
  const [phase, setPhase] = useState<"in" | "out">("in");
  const value = useMotionValue(0);
  const shown = useTransform(value, (v) => String(Math.max(0, Math.round(v))).padStart(2, "0"));
  const shift = useTransform(value, (v) => -v * TICK * 10);
  const startPath = useRef<string | null>(null);

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<Go>).detail;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.documentElement.dataset.tuning = "1";
      startPath.current = window.location.pathname;
      value.set(d.from);
      setPhase("in");
      setGo(d);
      const ctl = animate(value, d.to, { duration: reduce ? 0.2 : 1.05, ease: [0.65, 0, 0.35, 1], delay: reduce ? 0 : 0.15 });
      ctl.then(() => router.push(d.href, { scroll: true }));
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, [router, value]);

  // the new page is mounted: clear the blur
  useEffect(() => {
    if (!go || startPath.current === null || pathname === startPath.current) return;
    window.scrollTo(0, 0);
    const id = setTimeout(() => setPhase("out"), 120);
    return () => clearTimeout(id);
  }, [pathname, go]);

  const ticks = Array.from({ length: 401 }, (_, i) => i);

  return (
    <AnimatePresence onExitComplete={() => { delete document.documentElement.dataset.tuning; }}>
      {go && phase === "in" && (
        <motion.div
          key="tuner"
          className="fixed inset-0 z-[120] grid place-items-center"
          initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
          animate={{ opacity: 1, backdropFilter: "blur(18px)" }}
          exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          onAnimationComplete={() => undefined}
          style={{ background: "color-mix(in srgb, var(--bg) 55%, transparent)", WebkitBackdropFilter: "blur(18px)" }}
          aria-live="polite"
        >
          <div className="flex flex-col items-center text-center select-none">
            <span className="font-mono text-[11px] tracking-[0.3em] uppercase text-[var(--muted)]">
              {locale === "fr" ? "Ouverture" : "Opening"}
            </span>
            <motion.span className="mt-2 text-[clamp(64px,9vw,120px)] font-semibold leading-none tracking-[-0.05em] tabular-nums">{shown}</motion.span>
            <span className="mt-3 text-[15px] font-medium">{go.label}</span>
            <div className="relative mt-8 h-12 w-[min(420px,80vw)] overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_25%,#000_75%,transparent)]">
              <motion.div className="absolute left-1/2 top-0 flex items-start" style={{ x: shift }}>
                {ticks.map((i) => (
                  <span key={i} className="relative shrink-0" style={{ width: TICK }}>
                    <span className={`absolute left-0 top-2 w-px ${i % 10 === 0 ? "h-6 bg-[var(--ink)]" : i % 5 === 0 ? "h-4 bg-[var(--muted)]" : "h-3 bg-[var(--line)]"}`} />
                    {i % 10 === 0 && <span className="absolute left-0 top-9 -translate-x-1/2 font-mono text-[10px] text-[var(--muted)]">{String(i / 10).padStart(2, "0")}</span>}
                  </span>
                ))}
              </motion.div>
              <span className="absolute left-1/2 top-0 h-9 w-[2px] -translate-x-1/2 bg-[var(--accent-text)] shadow-[0_0_12px_var(--accent-text)]" />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
