"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DetailImage } from "./ProjectDetail";

export type GalleryLabels = { title: string; open: string; close: string; prev: string; next: string; count: string };
const ease = [0.22, 1, 0.36, 1] as const;

/*
 * Editorial grid: images go in groups of up to 5. On wide screens a group is a
 * 5-column grid (one large image, a column of smaller ones, a wide one under the
 * large one); every other group is mirrored so long galleries keep a rhythm.
 * On phones: large images full width, the others two by two.
 * Tiles crop the image (object-cover); a click opens it whole in a viewer.
 */
type Tile = { big: boolean; md: string };
const LAYOUTS: Record<number, [Tile[], Tile[]]> = {
  5: [
    [{ big: true, md: "md:col-[1/4] md:row-[1/4]" }, { big: false, md: "md:col-[4/6] md:row-[1/2]" }, { big: false, md: "md:col-[4/6] md:row-[2/3]" }, { big: false, md: "md:col-[4/6] md:row-[3/5]" }, { big: true, md: "md:col-[1/4] md:row-[4/5]" }],
    [{ big: true, md: "md:col-[3/6] md:row-[1/4]" }, { big: false, md: "md:col-[1/3] md:row-[1/2]" }, { big: false, md: "md:col-[1/3] md:row-[2/3]" }, { big: false, md: "md:col-[1/3] md:row-[3/5]" }, { big: true, md: "md:col-[3/6] md:row-[4/5]" }],
  ],
  4: [
    [{ big: true, md: "md:col-[1/4] md:row-[1/4]" }, { big: false, md: "md:col-[4/6] md:row-[1/2]" }, { big: false, md: "md:col-[4/6] md:row-[2/3]" }, { big: false, md: "md:col-[4/6] md:row-[3/4]" }],
    [{ big: true, md: "md:col-[3/6] md:row-[1/4]" }, { big: false, md: "md:col-[1/3] md:row-[1/2]" }, { big: false, md: "md:col-[1/3] md:row-[2/3]" }, { big: false, md: "md:col-[1/3] md:row-[3/4]" }],
  ],
  3: [
    [{ big: true, md: "md:col-[1/4] md:row-[1/3]" }, { big: false, md: "md:col-[4/6] md:row-[1/2]" }, { big: false, md: "md:col-[4/6] md:row-[2/3]" }],
    [{ big: true, md: "md:col-[3/6] md:row-[1/3]" }, { big: false, md: "md:col-[1/3] md:row-[1/2]" }, { big: false, md: "md:col-[1/3] md:row-[2/3]" }],
  ],
  2: [
    [{ big: false, md: "md:col-[1/4] md:row-[1/3]" }, { big: false, md: "md:col-[4/6] md:row-[1/3]" }],
    [{ big: false, md: "md:col-[1/3] md:row-[1/3]" }, { big: false, md: "md:col-[3/6] md:row-[1/3]" }],
  ],
  1: [[{ big: true, md: "md:col-[1/6] md:row-[1/4]" }], [{ big: true, md: "md:col-[1/6] md:row-[1/4]" }]],
};

/** Split into groups of 5; a remainder of 1 borrows one image from the previous group (4 + 2 reads better than 5 + 1). */
function groups(n: number) {
  const out: number[] = [];
  let left = n;
  while (left > 0) { const k = Math.min(5, left); out.push(k); left -= k; }
  if (out.length > 1 && out[out.length - 1] === 1) { out[out.length - 2] = 4; out[out.length - 1] = 2; }
  return out;
}

export function Gallery({ images, labels }: { images: DetailImage[]; labels: GalleryLabels }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!images.length) return null;
  const sizes = groups(images.length);
  const starts = sizes.map((_, g) => sizes.slice(0, g).reduce((a, b) => a + b, 0));
  return (
    <div className="grid gap-3 md:gap-4" data-testid="project-gallery">
      {sizes.map((size, g) => {
        const tiles = LAYOUTS[size][g % 2];
        const first = starts[g];
        return (
          <div key={g} className="grid grid-cols-2 gap-3 md:grid-cols-5 md:gap-4 md:auto-rows-[clamp(110px,10.5vw,200px)]" data-group={size}>
            {tiles.map((tile, k) => {
              const i = first + k;
              const img = images[i];
              const single = size === 1;
              // phones: small tiles go two by two; an odd last one takes the full width
              const smalls = tiles.map((x, j) => (!x.big && size !== 2 ? j : -1)).filter((j) => j >= 0);
              const wide = tile.big || (smalls.length % 2 === 1 && smalls[smalls.length - 1] === k);
              return (
                <motion.button
                  key={i}
                  type="button"
                  onClick={() => setOpen(i)}
                  aria-label={labels.open.replace("{n}", String(i + 1))}
                  data-tile={i}
                  className={`group relative overflow-hidden rounded-[14px] md:rounded-[16px] bg-[var(--bg-2)] cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-text)] ${wide ? "col-span-2" : "col-span-1"} ${single ? "" : wide ? "aspect-[4/3]" : size === 2 ? "aspect-[4/5]" : "aspect-square"} md:aspect-auto ${tile.md}`}
                  style={single ? { aspectRatio: `${img.w} / ${img.h}` } : undefined}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "0px 0px -8% 0px" }}
                  transition={{ duration: 0.9, ease, delay: Math.min(k, 4) * 0.07 }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- files are already optimised WebP from the upload pipeline */}
                  <img src={img.url} alt={img.alt} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.04]" />
                </motion.button>
              );
            })}
          </div>
        );
      })}
      <Viewer images={images} index={open} onClose={() => setOpen(null)} onMove={setOpen} labels={labels} />
    </div>
  );
}

function Viewer({ images, index, onClose, onMove, labels }: { images: DetailImage[]; index: number | null; onClose: () => void; onMove: (i: number) => void; labels: GalleryLabels }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const n = images.length;
  const go = useCallback((d: number) => { if (index != null) onMove((index + d + n) % n); }, [index, n, onMove]);
  const isOpen = index != null;
  // latest handlers for the key listener, without re-running the open/close effect
  const keys = useRef({ go, onClose });
  useEffect(() => { keys.current = { go, onClose }; });
  useEffect(() => {
    if (!isOpen) return;
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") keys.current.onClose();
      else if (e.key === "ArrowRight") keys.current.go(1);
      else if (e.key === "ArrowLeft") keys.current.go(-1);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = overflow; back?.focus?.(); };
  }, [isOpen]);
  const img = index != null ? images[index] : null;
  return (
    <AnimatePresence>
      {img && (
        <motion.div
          role="dialog" aria-modal="true" aria-label={img.alt || labels.count.replace("{n}", String(index! + 1)).replace("{total}", String(n))}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/90 p-4 md:p-10"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
          onClick={onClose} data-testid="gallery-viewer"
        >
          <motion.img
            key={img.url} src={img.url} alt={img.alt}
            className="max-h-full max-w-full rounded-[12px] object-contain"
            initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35, ease }}
            onClick={(e) => e.stopPropagation()}
          />
          <div className="absolute left-4 right-4 top-4 flex items-center justify-between text-white md:left-8 md:right-8 md:top-6" onClick={(e) => e.stopPropagation()}>
            <span className="font-mono text-[12px] tracking-[0.1em]" aria-live="polite">{labels.count.replace("{n}", String(index! + 1)).replace("{total}", String(n))}</span>
            <button ref={closeRef} type="button" onClick={onClose} className="rounded-full border border-white/30 px-4 py-2 text-[14px] hover:border-white" data-testid="gallery-close">{labels.close}</button>
          </div>
          {n > 1 && (
            <>
              <button type="button" aria-label={labels.prev} onClick={(e) => { e.stopPropagation(); go(-1); }} data-testid="gallery-prev"
                className="absolute left-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/30 text-white hover:border-white md:left-6">←</button>
              <button type="button" aria-label={labels.next} onClick={(e) => { e.stopPropagation(); go(1); }} data-testid="gallery-next"
                className="absolute right-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-white/30 text-white hover:border-white md:right-6">→</button>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
