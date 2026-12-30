"use client";
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import { useEffect, useRef, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Decorative 3D objects (rendered by scripts/decor, see its README). Purely visual: hidden from
 * assistive technology, never clickable, painted behind the content of their section, and out of
 * the layout flow. The parent needs `relative isolate`. Positions and sizes: `.decor-*` in globals.css.
 */
type Layer = { src: string; w: number; h: number; /** extra class: sway / float / second object of the group */ className?: string; depth?: number; /** soft cast shadow, a small separate image */ shadow?: boolean;
  /** scroll parallax in px at 1440 wide: offset when entering at the bottom, and when leaving at the top (0 = resting place, mid-screen) */ scroll?: [number, number] };

const SCENES = {
  plant: [
    { src: "plant-back", w: 760, h: 783, scroll: [70, -8], className: "decor-sway-a", depth: 5 },
    { src: "plant-front", w: 760, h: 783, scroll: [82, -12], className: "decor-sway-b", depth: 7 },
    { src: "plant-pot", w: 760, h: 783, scroll: [70, -8], depth: 5 },
  ],
  kamvas: [
    { src: "kamvas", w: 1000, h: 525, scroll: [70, -64], shadow: true, className: "decor-float", depth: 8 },
    { src: "stylus", w: 420, h: 613, scroll: [150, -124], shadow: true, className: "decor-float-alt", depth: 18 },
  ],
  swatches: [{ src: "swatches", w: 720, h: 429, scroll: [90, -60], shadow: true, className: "decor-float", depth: 10 }],
  "leaf-monstera": [{ src: "leaf-monstera", w: 440, h: 496, scroll: [120, -90], shadow: true, className: "decor-drift", depth: 14 }],
  "leaf-ovate": [{ src: "leaf-ovate", w: 360, h: 359, scroll: [200, -150], shadow: true, className: "decor-drift-alt", depth: 20 }],
  sprig: [{ src: "sprig", w: 900, h: 334, scroll: [90, 0], shadow: true, className: "decor-branch", depth: 8 }],
} satisfies Record<string, Layer[]>;

export function Decor({ name }: { name: keyof typeof SCENES }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false); // animations only run while on screen
  const [shown, setShown] = useState(false); // entrance, once
  const mx = useMotionValue(0), my = useMotionValue(0); // cursor, -1..1 from the centre of the window
  const x = useSpring(mx, { stiffness: 40, damping: 18 }), y = useSpring(my, { stiffness: 40, damping: 18 });

  // scroll parallax: progress of the object through the window (the footer branch ends with the page, so it rests sooner)
  const { scrollYProgress } = useScroll({ target: ref, offset: name === "sprig" ? ["start end", "end end"] : ["start end", "end start"] });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 32, restDelta: 0.0005 });
  const amp = useMotionValue(0); // 0 = still (phones, reduced motion), otherwise the scale from the 1440 design
  useEffect(() => {
    const fit = () => amp.set(reduced || window.innerWidth < 768 ? 0 : Math.min(window.innerWidth / 1440, 1.25));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [reduced, amp]);

  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => { setVisible(e.isIntersecting); if (e.isIntersecting) setShown(true); }, { rootMargin: "0px 0px -8% 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (reduced || !visible || !window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 1024px)").matches) return;
    const move = (e: PointerEvent) => { mx.set((e.clientX / window.innerWidth) * 2 - 1); my.set((e.clientY / window.innerHeight) * 2 - 1); };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [reduced, visible, mx, my]);

  return (
    <div ref={ref} aria-hidden="true" className={`decor decor-${name}`} data-shown={shown} data-visible={visible}>
      {(SCENES[name] as Layer[]).map((l) => <DecorLayer key={l.src} layer={l} x={x} y={y} progress={progress} amp={amp} rest={name === "sprig" ? 1 : name === "kamvas" ? 0.24 : 0.42} />)}
    </div>
  );
}

type LayerProps = { layer: Layer; x: MotionValue<number>; y: MotionValue<number>; progress: MotionValue<number>; amp: MotionValue<number>; rest: number };

function DecorLayer({ layer: { src, w, h, className = "", depth = 0, shadow, scroll: [from, to] = [0, 0] }, x, y, progress, amp, rest }: LayerProps) {
  const tx = useTransform(x, (v) => -v * depth);
  const ty = useTransform([y, progress, amp], ([cy, p, a]: number[]) => {
    const q = p < rest ? 1 - p / rest : (p - rest) / Math.max(1 - rest, 0.001);
    return -cy * depth * 0.6 + (p < rest ? from * q : to * q) * a;
  });
  return (
    <motion.div className={`decor-layer decor-layer-${src}`} style={{ x: tx, y: ty }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {shadow && <img src={`${BASE}/decor/${src}-shadow.webp`} alt="" loading="lazy" decoding="async" draggable={false} className={`decor-shadow ${className}`} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- already optimised WebP; loading="lazy" skips it where it is hidden */}
      <img src={`${BASE}/decor/${src}.webp`} width={w} height={h} alt="" loading="lazy" decoding="async" draggable={false} className={className} />
    </motion.div>
  );
}
