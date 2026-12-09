"use client";
import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { RollLink } from "@/components/ui/RollLink";
import { useSocialLinks } from "./Controls";

export function Footer() {
  const { t, data } = useSite();
  const href = useHref();
  const socials = useSocialLinks();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const y = useTransform(scrollYProgress, [0, 1], ["25%", "0%"]);
  const p = data.profile;
  const nav = [
    { label: t.nav.work, href: href("/work") },
    { label: t.nav.services, href: href("/services") },
    { label: t.nav.order, href: href("/order") },
    { label: t.nav.contact, href: href("/contact") },
  ];
  return (
    <footer ref={ref} className="relative overflow-hidden bg-[var(--bg-2)]">
      <motion.div style={{ y }} className="wrap pt-24 pb-8 flex flex-col gap-20">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-6">
            <p className="label mb-4">{t.footer.hello}</p>
            <a href={`mailto:${p.email}`} className="text-[clamp(20px,2.4vw,36px)] font-medium tracking-[-0.02em] break-all">
              <span className="roll"><span>{p.email}</span><span aria-hidden>{p.email}</span></span>
            </a>
            <p className="label mt-4">{p.location}</p>
          </div>
          <div className="md:col-span-3">
            <p className="label mb-4">{t.footer.menu}</p>
            <ul className="space-y-1">{nav.map((n) => <li key={n.href}><RollLink href={n.href}>{n.label}</RollLink></li>)}</ul>
          </div>
          {socials.length > 0 && (
            <div className="md:col-span-3">
              <p className="label mb-4">{t.footer.socials}</p>
              <ul className="space-y-1">
                {socials.map((s) => <li key={s.key}><RollLink href={s.href}>{s.label}</RollLink></li>)}
              </ul>
            </div>
          )}
        </div>
        <p className="font-semibold tracking-[-0.06em] leading-[0.85] text-[clamp(56px,15vw,260px)] whitespace-nowrap" aria-hidden>
          {p.artistName}
        </p>
        <div className="flex flex-wrap justify-between gap-4 label">
          <span>© {new Date().getFullYear()} {p.artistName}. {t.footer.rights}</span>
          <span>{p.location}</span>
        </div>
      </motion.div>
    </footer>
  );
}
