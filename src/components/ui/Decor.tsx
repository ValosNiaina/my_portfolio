"use client";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "framer-motion";
import { useEffect, useRef, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Decorative 3D objects (rendered by scripts/decor, see its README). Purely visual: hidden from
 * assistive technology, never clickable, painted behind the content of their section, and out of
 * the layout flow. The parent needs `relative isolate`. Positions and sizes: `.decor-*` in globals.css.
 */
type Layer = { src: string; w: number; h: number; /** extra class: sway / float / second object of the group */ className?: string; depth?: number; /** soft cast shadow, a small separate image */ shadow?: boolean };

const SCENES = {
  plant: [
    { src: "plant-back", w: 760, h: 783, className: "decor-sway-a", depth: 5 },
    { src: "plant-front", w: 760, h: 783, className: "decor-sway-b", depth: 7 },
    { src: "plant-pot", w: 760, h: 783, depth: 5 },
  ],
  kamvas: [
    { src: "kamvas", w: 1000, h: 525, shadow: true, className: "decor-float", depth: 8 },
    { src: "stylus", w: 420, h: 613, shadow: true, className: "decor-float-alt", depth: 18 },
  ],
  swatches: [{ src: "swatches", w: 720, h: 429, shadow: true, className: "decor-float", depth: 10 }],
  "leaf-monstera": [{ src: "leaf-monstera", w: 440, h: 496, shadow: true, className: "decor-drift", depth: 14 }],
  "leaf-ovate": [{ src: "leaf-ovate", w: 360, h: 359, shadow: true, className: "decor-drift-alt", depth: 20 }],
  sprig: [{ src: "sprig", w: 900, h: 334, shadow: true, className: "decor-branch", depth: 8 }],
} satisfies Record<string, Layer[]>;

export function Decor({ name }: { name: keyof typeof SCENES }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false); // animations only run while on screen
  const [shown, setShown] = useState(false); // entrance, once
  const mx = useMotionValue(0), my = useMotionValue(0); // cursor, -1..1 from the centre of the window
  const x = useSpring(mx, { stiffness: 40, damping: 18 }), y = useSpring(my, { stiffness: 40, damping: 18 });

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
      {(SCENES[name] as Layer[]).map((l) => <DecorLayer key={l.src} layer={l} x={x} y={y} />)}
    </div>
  );
}

function DecorLayer({ layer: { src, w, h, className = "", depth = 0, shadow }, x, y }: { layer: Layer; x: MotionValue<number>; y: MotionValue<number> }) {
  const tx = useTransform(x, (v) => -v * depth), ty = useTransform(y, (v) => -v * depth * 0.6);
  return (
    <motion.div className={`decor-layer decor-layer-${src}`} style={{ x: tx, y: ty }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {shadow && <img src={`${BASE}/decor/${src}-shadow.webp`} alt="" loading="lazy" decoding="async" draggable={false} className={`decor-shadow ${className}`} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- already optimised WebP; loading="lazy" skips it where it is hidden */}
      <img src={`${BASE}/decor/${src}.webp`} width={w} height={h} alt="" loading="lazy" decoding="async" draggable={false} className={className} />
    </motion.div>
  );
}
