"use client";
import { motion, useInView } from "framer-motion";
import { useRef, type ElementType } from "react";
import { easeOut } from "@/lib/motion";
import { Accent } from "./Accent";

/** Each line slides up from behind a mask, staggered. "*word*" is shown in the accent colour. */
export function RevealText({
  lines,
  as: Tag = "h2",
  className = "",
  delay = 0,
  immediate = false,
}: {
  lines: readonly string[];
  as?: ElementType;
  className?: string;
  delay?: number;
  immediate?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -12% 0px" });
  const show = immediate || inView;
  return (
    <Tag ref={ref} className={className}>
      {lines.map((l, i) => (
        <span key={i} className="line-mask">
          <motion.span
            initial={{ y: "110%", rotate: 2 }}
            animate={show ? { y: "0%", rotate: 0 } : undefined}
            transition={{ duration: 1.1, ease: easeOut, delay: delay + i * 0.09 }}
          >
            <Accent text={l} />
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}
