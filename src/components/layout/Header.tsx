"use client";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { ease, easeOut } from "@/lib/motion";
import { Roll, RollLink } from "@/components/ui/RollLink";
import { CurrencySwitch, LangSwitch, SocialIcons, ThemeToggle } from "./Controls";
import { MusicToggle } from "./MusicToggle";

export function Header() {
  const { t, data } = useSite();
  const href = useHref();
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

  const nav = [
    { label: t.nav.work, href: href("/work") },
    { label: t.nav.services, href: href("/services") },
    { label: t.nav.about, href: href("/#about") },
    { label: t.nav.contact, href: href("/contact") },
  ];

  return (
    <>
      <motion.header
        className="fixed inset-x-0 top-0 z-50 wrap mix-blend-difference text-white"
        animate={{ y: hidden && !open ? "-110%" : "0%" }}
        transition={{ duration: 0.6, ease }}
      >
        <div className="flex items-center justify-between gap-6 h-20 md:h-24">
          <div className="flex items-center gap-4">
            <Link href={href("/")} className="font-semibold tracking-tight text-lg whitespace-nowrap" aria-label={data.profile.artistName}>
              <Roll>{data.profile.artistName}</Roll>
            </Link>
            <span className="hidden md:block h-5 w-px bg-white/30" aria-hidden />
            <SocialIcons className="hidden md:flex -ml-1" size={36} />
          </div>
          <nav className="hidden lg:flex items-center gap-9 text-[15px]" aria-label="Main">
            {nav.map((n) => (
              <RollLink key={n.href} href={n.href} className={path === n.href ? "opacity-100" : "opacity-80"}>{n.label}</RollLink>
            ))}
          </nav>
          <div className="hidden lg:flex items-center gap-3">
            <CurrencySwitch />
            <span className="h-4 w-px bg-white/30" aria-hidden />
            <LangSwitch />
            <MusicToggle />
            <ThemeToggle />
          </div>
          <div className="flex lg:hidden items-center gap-2">
            <MusicToggle />
            <ThemeToggle />
            <button className="h-11 px-2 text-[15px]" aria-expanded={open} aria-controls="menu" onClick={() => setOpen((o) => !o)}>
              <Roll>{open ? t.header.close : t.header.menu}</Roll>
            </button>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="menu"
            className="fixed inset-0 z-40 bg-[var(--bg-2)] wrap pt-28 pb-10 flex flex-col justify-between lg:hidden"
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.8, ease }}
            data-lenis-prevent
          >
            <ul>
              {[...nav, { label: t.nav.order, href: href("/order") }].map((n, i) => (
                <li key={n.href} className="line-mask">
                  <motion.span initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ duration: 0.8, ease: easeOut, delay: 0.25 + i * 0.07 }}>
                    <Link href={n.href} className="h2 block py-1" onClick={() => setOpen(false)}>{n.label}</Link>
                  </motion.span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <SocialIcons className="-ml-2" />
              <div className="flex items-center gap-4">
                <CurrencySwitch />
                <LangSwitch />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
