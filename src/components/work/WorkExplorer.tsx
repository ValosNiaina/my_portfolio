"use client";

import { AnimatePresence, motion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { LiquidLayer, type QuadParams } from "./liquid";
import { tuneTo } from "./Tuner";
import { ReactionSummary } from "@/components/reactions/Reactions";

export type WorkItem = {
  /** one tile per project image: the image id (or -projectId for a project without images) */
  id: number;
  projectId: number;
  slug: string;
  /** position in the full list, shown as the project number */
  n: number;
  href: string;
  title: string;
  /** slug of the project's published category (null = shown under "All" only) */
  discipline: string | null;
  disciplineLabel: string;
  isCase: boolean;
  cover: { url: string; w: number; h: number; alt: string } | null;
};

export type WorkLabels = {
  work: string; all: string; caseStudy: string; category: string;
  grid: string; carousel: string; shuffle: string; hint: string; empty: string; open: string;
};

type View = "carousel" | "grid";
const VIEW_KEY = "vn-work-view";
const pad = (n: number) => String(n).padStart(2, "0");
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

/* ── Shared WebGL layer ─────────────────────────────────────── */

const LayerCtx = createContext<LiquidLayer | null>(null);

/** Registers an image with the water layer. Returns true once the layer draws it. */
function useLiquid(src: string | undefined, get: () => QuadParams | null) {
  const layer = useContext(LayerCtx);
  const [drawn, setDrawn] = useState(false);
  const getRef = useRef(get);
  useEffect(() => { getRef.current = get; });
  useEffect(() => {
    if (!layer || !src) return;
    return layer.add({ src, get: () => getRef.current(), onReady: setDrawn });
  }, [layer, src]);
  return layer ? drawn : false;
}

/* ── Explorer ─────────────────────────────────────── */

export function WorkExplorer({ items, labels, disciplines }: {
  items: WorkItem[];
  labels: WorkLabels;
  /** published portfolio categories, in dashboard order: one filter each */
  disciplines: { key: string; label: string; icon: string; description: string }[];
}) {
  const [filter, setFilter] = useState("all");
  const [view, setView] = useState<View>("carousel");
  const [order, setOrder] = useState(() => items.map((i) => i.id));
  const [active, setActive] = useState(0);
  const [layer, setLayer] = useState<LiquidLayer | null>(null);
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      const v = localStorage.getItem(VIEW_KEY);
      if (v === "grid" || v === "carousel") setView(v);
    } catch {}
  }, []);
  const chooseView = (v: View) => {
    setView(v);
    try { localStorage.setItem(VIEW_KEY, v); } catch {}
  };

  // one fixed canvas for every card image, attached to <body> so page transforms don't move it
  useEffect(() => {
    const c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:1";
    document.body.appendChild(c);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const l = LiquidLayer.create(c, still);
    if (l) l.clip = () => section.current?.getBoundingClientRect() ?? null;
    setLayer(l);
    return () => { l?.destroy(); c.remove(); };
  }, []);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const list = useMemo(
    () => order.map((id) => byId.get(id)!).filter((i) => i && (filter === "all" || (filter === "case" ? i.isCase : i.discipline === filter))),
    [order, byId, filter],
  );
  // the number beside "Work" counts projects, not image tiles
  const projectCount = useMemo(() => new Set(list.map((i) => i.projectId)).size, [list]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of items) if (i.discipline) m.set(i.discipline, (m.get(i.discipline) ?? 0) + 1);
    return m;
  }, [items]);
  const cases = items.filter((i) => i.isCase).length;
  const chips = [
    { key: "all", label: labels.all, count: items.length },
    ...(cases ? [{ key: "case", label: labels.caseStudy, count: cases }] : []),
    ...disciplines.map((d) => ({ key: d.key, label: d.label, icon: d.icon, count: counts.get(d.key) ?? 0 })),
  ];
  const description = disciplines.find((d) => d.key === filter)?.description ?? "";
  const [epoch, setEpoch] = useState(0); // bumps on filter/shuffle so the carousel replays its entrance

  const open = useCallback((it: WorkItem) => tuneTo({ href: it.href, from: 0, to: it.n, label: it.title }), []);
  const shuffle = () => {
    const a = [...order];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    setOrder(a);
    setEpoch((e) => e + 1);
  };
  const current = view === "carousel" ? list[active] : null;

  return (
    <LayerCtx.Provider value={layer}>
      <section ref={section} className="relative min-h-[100svh] pt-24 md:pt-28" aria-label={labels.work}>
        {/* top bar */}
        <div className="wrap relative z-[2] flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <div className="flex items-baseline gap-2 min-w-[150px]">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={current ? current.n : `g${projectCount}`}
                className="text-[22px] md:text-[26px] font-medium tabular-nums tracking-[-0.02em]"
                initial={{ y: 14, opacity: 0, filter: "blur(4px)" }}
                animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
                exit={{ y: -14, opacity: 0, filter: "blur(4px)" }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              >
                {pad(current ? current.n : projectCount)}
              </motion.span>
            </AnimatePresence>
            <span className="text-[13px] text-[var(--muted)]">{labels.work}</span>
            <Bars />
          </div>

          <div className="order-3 w-full md:order-none md:w-auto -mx-1 overflow-x-auto no-scrollbar">
            <ul className="flex items-center gap-1 px-1 whitespace-nowrap" role="tablist">
              {chips.map((c) => (
                <li key={c.key}>
                  <button
                    role="tab"
                    aria-selected={filter === c.key}
                    onClick={() => { setFilter(c.key); setActive(0); setEpoch((e) => e + 1); }}
                    className={`relative rounded-full px-3 py-1.5 text-[13px] transition-colors ${filter === c.key ? "text-[var(--bg)]" : "text-[var(--muted)] hover:text-[var(--ink)]"}`}
                  >
                    {filter === c.key && (
                      <motion.span layoutId="work-chip" className="absolute inset-0 rounded-full bg-[var(--ink)]" transition={{ type: "spring", stiffness: 380, damping: 32 }} />
                    )}
                    <span className="relative">{"icon" in c && c.icon && <span aria-hidden className="mr-1">{c.icon}</span>}{c.label}<sup className="ml-0.5 text-[9px] opacity-70">{c.count}</sup></span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-1.5">
            <IconBtn label={labels.grid} pressed={view === "grid"} onClick={() => chooseView("grid")}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect width="6" height="6" rx="1.5" /><rect x="8" width="6" height="6" rx="1.5" /><rect y="8" width="6" height="6" rx="1.5" /><rect x="8" y="8" width="6" height="6" rx="1.5" /></svg>
            </IconBtn>
            <IconBtn label={labels.carousel} pressed={view === "carousel"} onClick={() => chooseView("carousel")}>
              <svg width="16" height="14" viewBox="0 0 16 14" fill="currentColor"><rect x="4" y="1" width="8" height="12" rx="1.5" /><rect x="0" y="3" width="2.5" height="8" rx="1" /><rect x="13.5" y="3" width="2.5" height="8" rx="1" /></svg>
            </IconBtn>
            <IconBtn label={labels.shuffle} onClick={shuffle}>
              <svg width="15" height="14" viewBox="0 0 15 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M1 3h3c4 0 4 8 8 8h2M1 11h3c1.6 0 2.5-1.3 3.2-2.8M14 3h-2c-1.6 0-2.5 1.3-3.2 2.8M12 1l2 2-2 2M12 9l2 2-2 2" /></svg>
            </IconBtn>
          </div>
        </div>

        {description && <p className="wrap relative z-[2] mt-4 max-w-[640px] text-[14px] leading-[1.5] text-[var(--muted)]" data-testid="work-filter-description">{description}</p>}

        {list.length === 0 ? (
          <p className="wrap py-40 text-center text-[var(--muted)]">{labels.empty}</p>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            {view === "carousel" ? (
              <motion.div key="carousel" initial={{ opacity: 0, filter: "blur(10px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(10px)" }} transition={{ duration: 0.45 }}>
                <Carousel key={epoch} items={list} labels={labels} onActive={setActive} onOpen={open} />
              </motion.div>
            ) : (
              <motion.div key="grid" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, filter: "blur(10px)" }} transition={{ duration: 0.4 }}>
                <Grid key={epoch} items={list} onOpen={open} />
              </motion.div>
            )}
          </AnimatePresence>
        )}

        {/* plain links for screen readers and search engines */}
        <ul className="sr-only">
          {list.filter((i, k) => list.findIndex((x) => x.projectId === i.projectId) === k).map((i) => <li key={i.projectId}><a href={i.href}>{i.title} · {i.disciplineLabel}</a></li>)}
        </ul>
      </section>
    </LayerCtx.Provider>
  );
}

function IconBtn({ label, pressed, onClick, children }: { label: string; pressed?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick}
      className={`grid h-9 w-9 place-items-center rounded-full border transition-colors ${pressed ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--bg)]" : "border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--ink)]"}`}
    >
      {children}
    </button>
  );
}

/** Three small bars that pulse, like a live signal. */
function Bars() {
  return (
    <span className="inline-flex items-end gap-[2px] h-[10px] ml-1" aria-hidden>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i} className="w-[2px] bg-[var(--ink)] rounded-[1px]"
          animate={{ height: ["40%", "100%", "55%", "85%", "40%"] }}
          transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.18, ease: "easeInOut" }}
        />
      ))}
    </span>
  );
}

/* ── Carousel ─────────────────────────────────────── */

type Slot = { cx: number; cy: number; w: number; h: number; rotY: number; z: number; opacity: number; d: number };

function Carousel({ items, labels, onActive, onOpen }: {
  items: WorkItem[]; labels: WorkLabels; onActive: (i: number) => void; onOpen: (i: WorkItem) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLAnchorElement | null)[]>([]);
  const slots = useRef<Slot[]>([]);
  const st = useRef({ pos: -2.5, target: 0, vel: 0, bend: 0, persp: 1400, ox: 0, oy: 0 });
  const hover = useRef<{ i: number; mx: number; my: number; amt: number[] }>({ i: -1, mx: 0.5, my: 0.5, amt: [] });
  const [activeI, setActiveI] = useState(0);
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const N = items.length;

  const wrap = useCallback((d: number) => {
    if (N < 4) return d;
    return ((((d + N / 2) % N) + N) % N) - N / 2;
  }, [N]);

  // animation loop: positions every card, both the DOM element and the WebGL quad
  useEffect(() => {
    let raf = 0;
    let lastActive = -1;
    let lastBox = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const el = stage.current;
      if (!el) return;
      const s = st.current;
      const prev = s.pos;
      s.pos += (s.target - s.pos) * 0.085;
      if (Math.abs(s.target - s.pos) < 0.0005) s.pos = s.target;
      s.vel = s.pos - prev;
      s.bend += (clamp(Math.abs(s.vel) * 9, 0, 1) - s.bend) * 0.12;

      const r = el.getBoundingClientRect();
      const vw = r.width;
      s.ox = r.left + r.width / 2;
      s.oy = r.top + r.height / 2;
      s.persp = Math.max(900, vw * 1.1);
      el.style.perspective = `${s.persp}px`;
      const mobile = vw < 700;
      const Hc = Math.min(r.height * (mobile ? 0.62 : 0.74), 600);
      const Hs = Hc * (mobile ? 0.7 : 0.62);
      const gap = mobile ? 16 : 30;
      const slot = Hs * 1.32 + gap;
      const maxW = vw * (mobile ? 0.78 : 0.44);
      const aspect = (i: number) => clamp(items[i].cover ? items[i].cover!.w / items[i].cover!.h : 1, 0.72, 1.5);
      const activeW = (i: number) => Math.min(Hc * aspect(i), maxW);
      const f = ((s.pos % N) + N) % N;
      const i0 = Math.floor(f) % N, i1 = (i0 + 1) % N;
      const Ec = activeW(i0) + (activeW(i1) - activeW(i0)) * (f - Math.floor(f));
      const E = Math.max(0, (Ec - slot) / 2 + gap);

      let best = 0, bestD = Infinity;
      for (let i = 0; i < N; i++) {
        const d = wrap(i - s.pos);
        const ad = Math.abs(d);
        if (ad < bestD) { bestD = ad; best = i; }
        const k = smooth(clamp(1 - ad, 0, 1));
        let h = Hs + (Hc - Hs) * k;
        let w = h * aspect(i);
        const lim = Hs * 1.45 + (maxW - Hs * 1.45) * k;
        if (w > lim) { h *= lim / w; w = lim; }
        const x = d * slot + Math.sign(d) * Math.min(ad, 1) * E;
        const slotI: Slot = {
          cx: s.ox + x, cy: s.oy, w, h,
          rotY: -clamp(d, -3, 3) * (mobile ? 0.12 : 0.17),
          z: Math.min(ad, 4) * 34,
          opacity: clamp(4.6 - ad, 0, 1),
          d,
        };
        slots.current[i] = slotI;
        const a = cards.current[i];
        if (a) {
          a.style.width = `${w}px`;
          a.style.height = `${h}px`;
          a.style.transform = `translate3d(${x - w / 2}px, ${-h / 2}px, ${slotI.z}px) rotateY(${slotI.rotY}rad)`;
          a.style.opacity = String(slotI.opacity);
          a.style.zIndex = String(100 - Math.round(ad * 10));
          a.style.visibility = slotI.opacity <= 0 ? "hidden" : "visible";
        }
        const hv = hover.current;
        hv.amt[i] = (hv.amt[i] ?? 0) + ((hv.i === i ? 1 : 0) - (hv.amt[i] ?? 0)) * 0.08;
      }
      if (best !== lastActive) { lastActive = best; setActiveI(best); onActive(best); }
      const b = slots.current[best];
      if (b) {
        const nb = { x: b.cx - r.left - b.w / 2, y: b.cy - r.top - b.h / 2, w: b.w, h: b.h };
        const key = `${Math.round(nb.x)},${Math.round(nb.y)},${Math.round(nb.w)},${Math.round(nb.h)}`;
        if (key !== lastBox) { lastBox = key; setBox(nb); }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [items, N, wrap, onActive]);

  // wheel, drag and keys
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let snapT: ReturnType<typeof setTimeout> | undefined;
    const snap = () => { clearTimeout(snapT); snapT = setTimeout(() => { st.current.target = Math.round(st.current.target); }, 140); };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      st.current.target += clamp(d, -120, 120) / 260;
      snap();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => { el.removeEventListener("wheel", onWheel); clearTimeout(snapT); };
  }, []);

  const drag = useRef<{ x: number; y: number; start: number; moved: boolean; last: number; lastT: number; v: number } | null>(null);
  const slotPx = () => {
    const r = stage.current?.getBoundingClientRect();
    if (!r) return 300;
    const mobile = r.width < 700;
    const Hc = Math.min(r.height * (mobile ? 0.62 : 0.74), 600);
    return Hc * (mobile ? 0.7 : 0.62) * 1.32 + (mobile ? 16 : 30);
  };
  const go = (i: number) => {
    const s = st.current;
    s.target = Math.round(s.target) + wrap(i - Math.round(s.target));
  };

  return (
    <div className="relative">
      <div
        ref={stage}
        tabIndex={0}
        aria-roledescription="carousel"
        data-lenis-prevent
        aria-label={labels.hint}
        className="relative mt-2 h-[calc(100svh-210px)] min-h-[440px] max-h-[860px] select-none outline-none cursor-grab active:cursor-grabbing"
        style={{ touchAction: "pan-y" }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") { st.current.target = Math.round(st.current.target) + 1; e.preventDefault(); }
          if (e.key === "ArrowLeft") { st.current.target = Math.round(st.current.target) - 1; e.preventDefault(); }
          if (e.key === "Enter") onOpen(items[activeI]);
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          drag.current = { x: e.clientX, y: e.clientY, start: st.current.target, moved: false, last: e.clientX, lastT: performance.now(), v: 0 };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          if (!d.moved && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - d.y)) d.moved = true;
          if (!d.moved) return;
          const now = performance.now();
          d.v = (e.clientX - d.last) / Math.max(1, now - d.lastT);
          d.last = e.clientX;
          d.lastT = now;
          st.current.target = d.start - dx / slotPx();
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          drag.current = null;
          if (!d) return;
          if (d.moved) {
            st.current.target = Math.round(st.current.target - (d.v * 220) / slotPx());
            return;
          }
          // a click: open the centred card, or bring another card to the centre
          const hit = (document.elementsFromPoint(e.clientX, e.clientY).find((n) => (n as HTMLElement).dataset?.card) as HTMLElement | undefined);
          if (!hit) return;
          const i = Number(hit.dataset.card);
          if (i === activeI && Math.abs(st.current.pos - Math.round(st.current.pos)) < 0.15) onOpen(items[i]);
          else go(i);
        }}
        onPointerCancel={() => { drag.current = null; }}
        onPointerLeave={() => { hover.current.i = -1; }}
      >
        <div className="absolute left-1/2 top-1/2" style={{ transformStyle: "preserve-3d" }}>
          {items.map((it, i) => (
            <CarouselCard
              key={it.id} item={it} i={i}
              refEl={(a) => { cards.current[i] = a; }}
              getSlot={() => slots.current[i]}
              st={st} hover={hover}
              onHover={(mx, my) => { hover.current.i = i; hover.current.mx = mx; hover.current.my = my; }}
              onOpen={onOpen}
            />
          ))}
        </div>

        {/* title above and number / category below the centred card */}
        {box && items[activeI] && (
          <>
            <div className="pointer-events-none absolute z-[2]" style={{ left: box.x, top: box.y - 40, width: Math.max(box.w, 260) }}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={items[activeI].id}
                  className="text-[17px] md:text-[19px] font-semibold tracking-[-0.02em] truncate"
                  initial={{ opacity: 0, y: 10, filter: "blur(6px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -8, filter: "blur(6px)" }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                >
                  {items[activeI].title}
                </motion.p>
              </AnimatePresence>
            </div>
            <div className="pointer-events-none absolute z-[2] flex justify-between font-mono text-[11px] uppercase tracking-[0.08em]" style={{ left: box.x, top: box.y + box.h + 12, width: box.w }}>
              <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-text)]" />{pad(items[activeI].n)}<ReactionSummary target={`project:${items[activeI].projectId}`} className="ml-2 normal-case tracking-normal font-sans" /></span>
              <span><b className="font-semibold">{labels.category}</b> <span className="text-[var(--muted)]">{items[activeI].disciplineLabel}</span></span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function CarouselCard({ item, i, refEl, getSlot, st, hover, onHover, onOpen }: {
  item: WorkItem; i: number;
  refEl: (a: HTMLAnchorElement | null) => void;
  getSlot: () => Slot | undefined;
  st: React.RefObject<{ pos: number; target: number; vel: number; bend: number; persp: number; ox: number; oy: number }>;
  hover: React.RefObject<{ i: number; mx: number; my: number; amt: number[] }>;
  onHover: (mx: number, my: number) => void;
  onOpen: (i: WorkItem) => void;
}) {
  const drawn = useLiquid(item.cover?.url, () => {
    const s = getSlot();
    if (!s) return null;
    const h = hover.current;
    return {
      cx: s.cx, cy: s.cy, w: s.w, h: s.h, rotY: s.rotY, z: s.z, persp: st.current.persp, ox: st.current.ox, oy: st.current.oy,
      radius: 12, opacity: s.opacity, bend: st.current.bend, hover: h.amt[i] ?? 0, mx: h.i === i ? h.mx : 0.5, my: h.i === i ? h.my : 0.5,
    };
  });
  return (
    <a
      ref={refEl}
      href={item.href}
      data-card={i}
      draggable={false}
      aria-label={item.title}
      onClick={(e) => { e.preventDefault(); if (e.detail === 0) onOpen(item); }}
      onPointerMove={(e) => {
        const el = e.currentTarget;
        onHover(clamp(e.nativeEvent.offsetX / el.clientWidth, 0, 1), clamp(e.nativeEvent.offsetY / el.clientHeight, 0, 1));
      }}
      className="absolute left-0 top-0 block rounded-[12px] overflow-hidden will-change-transform"
      style={{ transformOrigin: "50% 50%", backfaceVisibility: "hidden" }}
    >
      {item.cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.cover.url} alt={item.cover.alt || item.title} draggable={false} className="pointer-events-none h-full w-full object-cover transition-opacity duration-300" style={{ opacity: drawn ? 0 : 1 }} />
      ) : (
        <span className="grid h-full w-full place-items-center bg-[var(--bg-2)] p-4 text-center font-medium">{item.title}</span>
      )}
    </a>
  );
}

/* ── Grid ─────────────────────────────────────── */

function useColumns() {
  const [n, setN] = useState(4);
  useEffect(() => {
    const f = () => setN(window.innerWidth < 640 ? 2 : window.innerWidth < 1024 ? 3 : 4);
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return n;
}

const PARALLAX = [0, 140, -60, 220];

function Grid({ items, onOpen }: { items: WorkItem[]; onOpen: (i: WorkItem) => void }) {
  const cols = useColumns();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const columns = useMemo(() => {
    const c: WorkItem[][] = Array.from({ length: cols }, () => []);
    const hgt = Array(cols).fill(0);
    for (const it of items) {
      const k = hgt.indexOf(Math.min(...hgt));
      c[k].push(it);
      hgt[k] += it.cover ? clamp(it.cover.h / it.cover.w, 0.6, 1.5) : 1;
    }
    return c;
  }, [items, cols]);

  return (
    <div ref={ref} className="wrap mt-8 pb-32 flex gap-3 md:gap-4 items-start">
      {columns.map((col, k) => (
        <GridColumn key={k} progress={scrollYProgress} shift={cols === 4 ? PARALLAX[k] : cols === 3 ? [0, 120, -40][k] : [0, 80][k]}>
          {col.map((it, j) => <GridCard key={it.id} item={it} delay={(k + j) * 0.06} onOpen={onOpen} />)}
        </GridColumn>
      ))}
    </div>
  );
}

function GridColumn({ progress, shift, children }: { progress: MotionValue<number>; shift: number; children: React.ReactNode }) {
  const y = useTransform(progress, [0, 1], [shift * 0.5, -shift * 0.5]);
  return <motion.div style={{ y }} className="flex-1 min-w-0 flex flex-col gap-3 md:gap-4">{children}</motion.div>;
}

function GridCard({ item, delay, onOpen }: { item: WorkItem; delay: number; onOpen: (i: WorkItem) => void }) {
  const el = useRef<HTMLAnchorElement>(null);
  const appear = useRef(0);
  const hv = useRef({ on: false, amt: 0, mx: 0.5, my: 0.5 });
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        appear.current = performance.now() + delay * 1000;
        setSeen(true);
        io.disconnect();
      }
    }, { rootMargin: "0px 0px -8% 0px" });
    io.observe(node);
    return () => io.disconnect();
  }, [delay]);

  const drawn = useLiquid(item.cover?.url, () => {
    const node = el.current;
    if (!node || !appear.current) return null;
    const r = node.getBoundingClientRect();
    const t = clamp((performance.now() - appear.current) / 900, 0, 1);
    const e = 1 - Math.pow(1 - t, 3);
    const h = hv.current;
    h.amt += ((h.on ? 1 : 0) - h.amt) * 0.08;
    const cy = r.top + r.height / 2 + (1 - e) * 60;
    return {
      cx: r.left + r.width / 2, cy, w: r.width, h: r.height, rotY: 0, z: 0, persp: 1200, ox: r.left + r.width / 2, oy: cy,
      radius: 14, opacity: e, bend: (1 - e) * 0.6, hover: h.amt, mx: h.mx, my: h.my,
    };
  });

  const ratio = item.cover ? clamp(item.cover.h / item.cover.w, 0.6, 1.5) : 1;
  return (
    <div className="flex flex-col gap-2">
    <a
      ref={el}
      href={item.href}
      onClick={(e) => { e.preventDefault(); onOpen(item); }}
      onPointerEnter={() => { hv.current.on = true; }}
      onPointerLeave={() => { hv.current.on = false; }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        hv.current.mx = (e.clientX - r.left) / r.width;
        hv.current.my = (e.clientY - r.top) / r.height;
      }}
      className="group relative block w-full overflow-hidden rounded-[14px]"
      style={{ aspectRatio: `1 / ${ratio}` }}
      aria-label={item.title}
    >
      {item.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.cover.url} alt={item.cover.alt || item.title} loading="lazy"
          className="absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-[900ms] ease-[cubic-bezier(.22,1,.36,1)]"
          style={{ opacity: drawn ? 0 : seen ? 1 : 0, transform: seen ? "none" : "translateY(60px)" }}
        />
      )}
      <span className="pointer-events-none absolute left-3 bottom-3 z-[2] translate-y-2 rounded-full bg-[color-mix(in_srgb,var(--bg)_85%,transparent)] px-3 py-1.5 text-[12px] font-medium opacity-0 backdrop-blur transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
        {item.title}
      </span>
    </a>
    {/* below the image: the WebGL layer paints over anything placed on top of it */}
    <ReactionSummary target={`project:${item.projectId}`} className="px-1" />
    </div>
  );
}
