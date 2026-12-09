"use client";
import { motion } from "framer-motion";
import { useState } from "react";
import { isTuning } from "@/components/work/Tuner";
import { ease } from "@/lib/motion";

/**
 * Page transition: a panel wipes off the screen upward on each route.
 * When a project is opened from the Work page, the blur "tuning" overlay
 * handles the transition instead, so the page simply settles into place.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const [tuning] = useState(isTuning);
  if (tuning)
    return (
      <motion.main initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>
        {children}
      </motion.main>
    );
  return (
    <>
      <motion.div
        aria-hidden
        className="fixed inset-0 z-[80] bg-[var(--bg-2)] pointer-events-none origin-top"
        initial={{ scaleY: 1 }}
        animate={{ scaleY: 0 }}
        transition={{ duration: 0.9, ease }}
      />
      <motion.main
        initial={{ opacity: 0, y: 60 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.25 }}
      >
        {children}
      </motion.main>
    </>
  );
}
