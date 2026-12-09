"use client";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { plain } from "@/components/ui/Accent";
import { easeOut } from "@/lib/motion";

type Word = { w: string; accent: boolean; glue?: boolean };

function words(phrase: string): Word[] {
  const out: Word[] = [];
  phrase.split(/(\*[^*]+\*)/g).filter(Boolean).forEach((seg) => {
    const accent = seg.startsWith("*") && seg.endsWith("*");
    // a segment that starts without a space (e.g. "." after "*digital products*") sticks to the previous word
    const glueFirst = !accent && out.length > 0 && !/^\s/.test(seg);
    (accent ? seg.slice(1, -1) : seg).split(/\s+/).filter(Boolean).forEach((w, i) => out.push({ w, accent, glue: i === 0 && glueFirst }));
  });
  return out;
}

const Line = ({ list }: { list: Word[] }) => (
  <>
    {list.map((x, i) => (
      <span key={i} className={x.accent ? "accent" : undefined}>{x.w}{i < list.length - 1 && !list[i + 1].glue ? " " : ""}</span>
    ))}
  </>
);

/**
 * One phrase at a time, words slide up from a mask and leave upward.
 * Every phrase is also rendered invisibly in the same grid cell, so the block
 * always has the height of the longest phrase: no layout jump between phrases.
 */
export function RotatingHeadline({ phrases, start, interval = 5000, className = "" }: {
  phrases: string[]; start: boolean; interval?: number; className?: string;
}) {
  const [i, setI] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!start || phrases.length < 2) return;
    const id = setInterval(() => setI((n) => (n + 1) % phrases.length), interval);
    return () => clearInterval(id);
  }, [start, phrases.length, interval]);

  const parsed = phrases.map(words);
  return (
    <h1 className={className}>
      <span className="sr-only">{phrases.map(plain).join(" ")}</span>
      <span aria-hidden className="grid">
        {parsed.map((p, k) => (
          <span key={`s${k}`} className="col-start-1 row-start-1 invisible"><Line list={p} /></span>
        ))}
        <AnimatePresence initial={true}>
          {start && (
            <motion.span key={i} className="col-start-1 row-start-1" exit={{ opacity: reduce ? 0 : 1 }} transition={{ duration: 0.6 }}>
              {parsed[i].map((x, k) => (
                <span key={k} className="inline-block overflow-hidden align-top pb-[0.12em] -mb-[0.12em]">
                  <motion.span
                    className={`inline-block ${x.accent ? "accent" : ""}`}
                    initial={reduce ? { opacity: 0 } : { y: "110%" }}
                    animate={reduce ? { opacity: 1 } : { y: "0%" }}
                    exit={reduce ? { opacity: 0 } : { y: "-110%" }}
                    transition={{ duration: reduce ? 0.4 : 0.9, ease: reduce ? "linear" : easeOut, delay: reduce ? 0 : k * 0.04 }}
                  >
                    {x.w}
                  </motion.span>
                  {k < parsed[i].length - 1 && !parsed[i][k + 1].glue ? "\u00a0" : ""}
                </span>
              ))}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </h1>
  );
}
