"use client";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { site } from "@/content/site";
import { ease, easeOut } from "@/lib/motion";
import { Roll, RollLink } from "@/components/ui/RollLink";

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setHidden(y > 200 && y > prev);
  });
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  return (
    <>
      <motion.header
        className="fixed inset-x-0 top-0 z-50 wrap mix-blend-difference text-white"
        animate={{ y: hidden && !open ? "-110%" : "0%" }}
        transition={{ duration: 0.6, ease }}
      >
        <div className="flex items-center justify-between h-20 md:h-24">
          <Link href="/" className="font-semibold tracking-tight text-lg" aria-label="Home">
            <Roll>{site.name}</Roll>
          </Link>
          <nav className="hidden md:flex items-center gap-10 text-[15px]">
            {site.nav.map((n) => (
              <RollLink key={n.href} href={n.href} className={path === n.href ? "opacity-100" : "opacity-80"}>
                {n.label}
              </RollLink>
            ))}
          </nav>
          <button
            className="md:hidden h-11 px-1 text-[15px]"
            aria-expanded={open}
            aria-controls="menu"
            onClick={() => setOpen((o) => !o)}
          >
            <Roll>{open ? "Close" : "Menu"}</Roll>
          </button>
        </div>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="menu"
            className="fixed inset-0 z-40 bg-[var(--bg-2)] wrap pt-28 pb-10 flex flex-col justify-between md:hidden"
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.8, ease }}
          >
            <ul>
              {site.nav.map((n, i) => (
                <li key={n.href} className="line-mask">
                  <motion.span
                    initial={{ y: "100%" }}
                    animate={{ y: 0 }}
                    transition={{ duration: 0.8, ease: easeOut, delay: 0.25 + i * 0.07 }}
                  >
                    <Link href={n.href} className="h2 block py-1" onClick={() => setOpen(false)}>
                      {n.label}
                    </Link>
                  </motion.span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-x-6 gap-y-2 label">
              {site.socials.map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noreferrer">{s.label}</a>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
