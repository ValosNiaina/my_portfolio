"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { categories, allServices, formatPrice } from "@/content/services";
import { Reveal } from "@/components/ui/Reveal";
import { ease } from "@/lib/motion";
import { OrderPanel } from "./OrderPanel";

export function ServicesShop() {
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  // keep the selection if the visitor reloads
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem("order") ?? "[]");
      if (Array.isArray(s)) setPicked(s.filter((id) => allServices.some((x) => x.id === id)));
    } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem("order", JSON.stringify(picked)); } catch {}
  }, [picked]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const items = useMemo(() => allServices.filter((s) => picked.includes(s.id)), [picked]);
  const total = items.reduce((n, s) => n + s.price, 0);

  return (
    <>
      <nav className="wrap sticky top-0 z-20 py-4 bg-[var(--bg)]/90 backdrop-blur flex gap-2 overflow-x-auto [scrollbar-width:none]">
        {categories.map((c) => (
          <a key={c.id} href={`#${c.id}`} className="shrink-0 rounded-full border border-[var(--line)] px-4 py-2 text-[14px] hover:border-[var(--ink)] transition-colors">
            {c.number} {c.title}
          </a>
        ))}
      </nav>

      {categories.map((c) => (
        <section key={c.id} id={c.id} className="wrap py-20 md:py-28 scroll-mt-20">
          <div className="grid gap-6 md:grid-cols-12 mb-10 md:mb-16">
            <p className="label md:col-span-3 pt-3">{c.number}</p>
            <div className="md:col-span-9">
              <Reveal><h2 className="h2">{c.title}</h2></Reveal>
              <p className="text-[var(--muted)] mt-6 max-w-[52ch]">{c.summary}</p>
            </div>
          </div>
          <ul className="md:ml-[25%]">
            {c.services.map((s, i) => {
              const on = picked.includes(s.id);
              return (
                <Reveal key={s.id} delay={i * 0.04} y={20}>
                  <li className="rule">
                    <div className="grid grid-cols-[1fr_auto] md:grid-cols-12 gap-x-6 gap-y-2 py-6 items-center">
                      <div className="md:col-span-6">
                        <h3 className="text-[21px] md:text-[24px] font-medium tracking-[-0.02em]">{s.name}</h3>
                        <p className="text-[var(--muted)] text-[15px]">{s.description} · {s.delivery}</p>
                      </div>
                      <p className="md:col-span-3 text-[22px] md:text-[26px] font-medium tabular-nums whitespace-nowrap md:text-right">
                        {formatPrice(s.price)}
                      </p>
                      <div className="col-span-2 md:col-span-3 md:justify-self-end">
                        <button
                          className={`btn !h-12 !px-5 !text-[15px] ${on ? "!bg-[var(--accent)] !text-[#0d0d0c] !border-[var(--accent)]" : ""}`}
                          aria-pressed={on}
                          onClick={() => toggle(s.id)}
                        >
                          {on ? "Added ✓" : "Add to order"}
                        </button>
                      </div>
                    </div>
                  </li>
                </Reveal>
              );
            })}
          </ul>
        </section>
      ))}

      <AnimatePresence>
        {items.length > 0 && !open && (
          <motion.div
            className="fixed z-40 bottom-4 inset-x-4 md:inset-x-auto md:right-8 md:bottom-8 md:w-[440px]"
            initial={{ y: 140 }}
            animate={{ y: 0 }}
            exit={{ y: 140 }}
            transition={{ duration: 0.6, ease }}
          >
            <div className="bg-[var(--ink)] text-[#0d0d0c] rounded-full pl-7 pr-2 py-2 flex items-center justify-between gap-4 shadow-2xl">
              <div className="leading-tight">
                <p className="text-[13px] opacity-60">{items.length} service{items.length > 1 ? "s" : ""}</p>
                <p className="text-[20px] font-semibold tabular-nums">{formatPrice(total)}</p>
              </div>
              <button className="btn btn-solid !bg-[#0d0d0c] !text-[var(--ink)] !border-[#0d0d0c] hover:!text-[#0d0d0c]" onClick={() => setOpen(true)}>
                Order now →
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <OrderPanel
        open={open}
        onClose={() => setOpen(false)}
        items={items}
        total={total}
        onRemove={toggle}
        onDone={() => setPicked([])}
      />
    </>
  );
}
