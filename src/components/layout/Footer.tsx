"use client";
import { motion, useScroll, useTransform } from "framer-motion";
import Link from "next/link";
import { useRef } from "react";
import { reopenConsent } from "@/lib/consent";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { Decor } from "@/components/ui/Decor";
import { RollLink } from "@/components/ui/RollLink";
import { SocialIcons, useSocialLinks } from "./Controls";
import { BigName } from "./BigName";
import { DownloadLinks } from "./Downloads";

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
    <footer ref={ref} className="relative isolate overflow-hidden bg-[var(--bg-2)]">
      <Decor name="sprig" />
      <motion.div style={{ y }} className="wrap pt-24 pb-8 flex flex-col gap-20">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-6">
            <p className="label mb-4">{t.footer.hello}</p>
            <a href={`mailto:${p.email}`} className="text-[clamp(20px,2.4vw,36px)] font-medium tracking-[-0.02em] break-all">
              <span className="roll"><span>{p.email}</span><span aria-hidden>{p.email}</span></span>
            </a>
            <p className="label mt-4">{p.location}</p>
            <DownloadLinks className="mt-6" />
          </div>
          <div className="md:col-span-3">
            <p className="label mb-4">{t.footer.menu}</p>
            <ul className="space-y-1">{nav.map((n) => <li key={n.href}><RollLink href={n.href}>{n.label}</RollLink></li>)}</ul>
          </div>
          <div className="md:col-span-3">
            <p className="label mb-4">{t.footer.socials}</p>
            <ul className="space-y-1">
              {socials.map((s) => (
                <li key={s.key}>
                  <a href={s.href} {...(s.set ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="group inline-flex items-center gap-3">
                    <span className="grid place-items-center h-8 w-8 rounded-full border border-[var(--line)] transition-colors group-hover:border-[var(--accent-text)] group-hover:text-[var(--accent-text)]"><s.Icon /></span>
                    <span className="roll"><span>{s.label}</span><span aria-hidden>{s.label}</span></span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <BigName text={p.artistName} />
        <div className="flex flex-wrap justify-between gap-4 label">
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <span>© {new Date().getFullYear()} {p.artistName}. {t.footer.rights}</span>
            <Link href={href("/privacy")} className="underline-offset-4 hover:underline">{t.footer.privacy}</Link>
            {process.env.NEXT_PUBLIC_DEMO !== "1" && <button type="button" onClick={reopenConsent} className="underline-offset-4 hover:underline">{t.footer.settings}</button>}
          </span>
          <SocialIcons size={32} className="-my-2" />
        </div>
      </motion.div>
    </footer>
  );
}
