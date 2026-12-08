"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { site } from "@/content/site";
import { ease } from "@/lib/motion";

/** Counter 0→100, then the panel lifts away. Shown once per browser session. */
export function Preloader() {
  const [n, setN] = useState(0);
  const [done, setDone] = useState(false);
  const [skip, setSkip] = useState<boolean | null>(null);

  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem("pl") === "1"; } catch {}
    setSkip(seen);
    if (seen) { setDone(true); return; }
    let v = 0;
    const id = setInterval(() => {
      v = Math.min(100, v + Math.ceil(Math.random() * 9));
      setN(v);
      if (v >= 100) {
        clearInterval(id);
        setTimeout(() => {
          setDone(true);
          try { sessionStorage.setItem("pl", "1"); } catch {}
        }, 350);
      }
    }, 60);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.loaded = done ? "1" : "0";
    window.dispatchEvent(new Event(done ? "preloader:done" : "preloader:start"));
  }, [done]);

  if (skip) return null;
  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          className="fixed inset-0 z-[100] flex flex-col justify-between bg-[var(--bg-2)] wrap py-8"
          exit={{ y: "-100%" }}
          transition={{ duration: 1, ease }}
        >
          <div className="flex justify-between label">
            <span>{site.name}</span>
            <span>Portfolio ©{new Date().getFullYear()}</span>
          </div>
          <div className="flex items-end justify-between">
            <span className="line-mask h3">
              <motion.span initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ duration: 0.9, ease }}>
                {site.role}
              </motion.span>
            </span>
            <span className="display tabular-nums" aria-live="polite">{n}</span>
          </div>
          <motion.div
            className="absolute left-0 bottom-0 h-[3px] bg-[var(--accent)]"
            style={{ width: `${n}%` }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Wait for the preloader before playing hero entrance animations. */
export function usePreloaderDone() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (document.documentElement.dataset.loaded === "1") setOk(true);
    const on = () => setOk(true);
    window.addEventListener("preloader:done", on);
    return () => window.removeEventListener("preloader:done", on);
  }, []);
  return ok;
}
