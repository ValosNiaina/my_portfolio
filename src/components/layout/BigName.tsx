"use client";
import { motion, useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";

/**
 * The artist name in the footer, at half the container width. Letters rise one after
 * another when it scrolls into view, and each letter lifts as the mouse passes.
 */
export function BigName({ text }: { text: string }) {
  const box = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<number | null>(null);
  const inView = useInView(box, { once: true, margin: "0px 0px -10% 0px" });

  // font size that makes the name exactly as wide as the container
  useEffect(() => {
    const fit = () => {
      if (!box.current || !probe.current) return;
      const w = probe.current.getBoundingClientRect().width; // measured at 100px
      if (w) setSize((box.current.clientWidth / w) * 100 * 0.995 * 0.5); // half the container width (requested 2026-12-09)
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (box.current) ro.observe(box.current);
    document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, [text]);

  const letters = Array.from(text);
  return (
    <div ref={box} className="relative w-full select-none" aria-label={text} role="img">
      <span ref={probe} aria-hidden className="pointer-events-none invisible absolute whitespace-nowrap font-semibold tracking-[-0.06em]" style={{ fontSize: 100 }}>{text}</span>
      <p aria-hidden className="flex whitespace-nowrap font-semibold tracking-[-0.06em] leading-[0.82]" style={{ fontSize: size ?? "7.5vw" }}>
        {letters.map((ch, i) => (
          <span key={i} className="inline-block overflow-hidden pb-[0.06em] -mb-[0.06em]">
            <motion.span
              className="inline-block will-change-transform"
              initial={{ y: "110%", rotate: 8 }}
              animate={inView ? { y: "0%", rotate: 0 } : undefined}
              transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.05 + i * 0.045 }}
              whileHover={{ y: "-12%", color: "var(--accent-text)", transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } }}
            >
              {ch === " " ? " " : ch}
            </motion.span>
          </span>
        ))}
      </p>
    </div>
  );
}
