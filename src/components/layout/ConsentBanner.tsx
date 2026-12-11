"use client";
import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useHref, useSite } from "@/components/providers/SiteProvider";
import { getConsent, onConsentChange, setConsent } from "@/lib/consent";

/** Asks once for optional analytics. Nothing optional runs until "Accept". */
export function ConsentBanner() {
  const { t } = useSite();
  const href = useHref();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_DEMO === "1") return;
    const check = () => setOpen(getConsent() === null);
    const id = window.setTimeout(check, 1800); // after the intro, never over the first impression
    const off = onConsentChange(check);
    return () => { clearTimeout(id); off(); };
  }, []);
  const choose = (v: "yes" | "no") => { setConsent(v); setOpen(false); };
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog" aria-live="polite" aria-label={t.footer.settings} data-no-track
          initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="fixed z-[60] bottom-4 left-4 right-4 md:left-auto md:right-6 md:bottom-6 md:max-w-[420px] rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-5 shadow-2xl"
        >
          <p className="text-[14px] leading-[1.5]">{t.consent.text}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-solid !h-10 !px-5" onClick={() => choose("yes")}>{t.consent.accept}</button>
            <button type="button" className="btn !h-10 !px-5" onClick={() => choose("no")}>{t.consent.decline}</button>
            <Link href={href("/privacy")} className="text-[13px] underline text-[var(--muted)] ml-auto">{t.consent.more}</Link>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
