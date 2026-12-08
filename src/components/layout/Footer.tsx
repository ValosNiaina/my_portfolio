"use client";
import { motion, useScroll, useTransform } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { site } from "@/content/site";
import { RollLink } from "@/components/ui/RollLink";

export function Footer() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const y = useTransform(scrollYProgress, [0, 1], ["25%", "0%"]);
  const [time, setTime] = useState("");
  useEffect(() => {
    const f = () => setTime(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
    f();
    const id = setInterval(f, 30_000);
    return () => clearInterval(id);
  }, []);
  return (
    <footer ref={ref} className="relative overflow-hidden bg-[var(--bg-2)]">
      <motion.div style={{ y }} className="wrap pt-24 pb-8 flex flex-col gap-20">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-6">
            <p className="label mb-4">Say hello</p>
            <a href={`mailto:${site.email}`} className="h3 break-words">
              <span className="roll"><span>{site.email}</span><span aria-hidden>{site.email}</span></span>
            </a>
          </div>
          <div className="md:col-span-3">
            <p className="label mb-4">Menu</p>
            <ul className="space-y-1">
              {site.nav.map((n) => <li key={n.href}><RollLink href={n.href}>{n.label}</RollLink></li>)}
            </ul>
          </div>
          <div className="md:col-span-3">
            <p className="label mb-4">Socials</p>
            <ul className="space-y-1">
              {site.socials.map((s) => <li key={s.label}><RollLink href={s.href}>{s.label}</RollLink></li>)}
            </ul>
          </div>
        </div>
        <p className="font-semibold tracking-[-0.06em] leading-[0.8] text-[clamp(64px,17vw,300px)] whitespace-nowrap">
          {site.name}
        </p>
        <div className="flex flex-wrap justify-between gap-4 label">
          <span>©{new Date().getFullYear()} {site.name}</span>
          <span>{site.location} · {time}</span>
        </div>
      </motion.div>
    </footer>
  );
}
