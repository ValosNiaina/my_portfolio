"use client";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useId } from "react";
import { useSite } from "@/components/providers/SiteProvider";
import { react, useReactions } from "@/lib/reactions/client";
import { REACTIONS, reactionOf, topReaction, total } from "@/lib/reactions/types";

const count = (tr: { one: string; many: string }, n: number) => (n === 1 ? tr.one : tr.many.replace("{n}", String(n)));
const DEMO = process.env.NEXT_PUBLIC_DEMO === "1"; // the static preview has no server

function Count({ n }: { n: number | null }) {
  const still = useReducedMotion();
  return (
    <span className="relative inline-flex h-[1.2em] min-w-[1ch] overflow-hidden tabular-nums">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={n ?? "–"}
          initial={still ? false : { y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={still ? undefined : { y: "-100%", opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="block leading-[1.2]"
        >
          {n ?? "–"}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function MostLovedBadge({ className = "" }: { className?: string }) {
  const { t } = useSite();
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border border-[color-mix(in_srgb,var(--accent-text)_45%,transparent)] px-2.5 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--accent-text)] ${className}`}>
      <span aria-hidden>❤️</span>{t.reactions.mostLoved}
    </span>
  );
}

/** Full reaction control: five reactions, counts, total, most popular. */
export function ReactionBar({ target, title, className = "" }: { target: string; title?: string; className?: string }) {
  const { t, locale } = useSite();
  const id = useId();
  const still = useReducedMotion();
  const r = useReactions(target, !DEMO);
  if (DEMO) return null;
  const tr = t.reactions;
  const sum = total(r.counts);
  const top = topReaction(r.counts);
  const topR = top ? reactionOf(top) : null;
  const ready = r.status === "ready";
  return (
    <section aria-labelledby={`${id}-h`} className={`grid gap-3 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 id={`${id}-h`} className="text-[15px] font-semibold">{title ?? tr.label}</h2>
        {r.mostLoved && <MostLovedBadge />}
      </div>
      <div role="group" aria-label={tr.label} className="flex flex-wrap gap-2">
        {REACTIONS.map((x) => {
          const on = r.mine === x.key;
          const n = ready ? r.counts[x.key] ?? 0 : null;
          const name = locale === "fr" ? x.fr : x.en;
          return (
            <button
              key={x.key}
              type="button"
              disabled={!ready || r.busy}
              aria-pressed={on}
              aria-label={`${name}: ${n ?? "…"}`}
              title={name}
              onClick={() => react(target, on ? null : x.key)}
              className={`group inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-[14px] font-medium transition-[border-color,background-color,color] duration-200 disabled:cursor-default ${
                on
                  ? "border-[var(--accent-text)] bg-[color-mix(in_srgb,var(--accent-text)_12%,transparent)] text-[var(--accent-text)]"
                  : "border-[var(--line)] text-[var(--ink)] enabled:hover:border-[var(--ink)]"
              } ${!ready ? "opacity-60" : ""}`}
            >
              <motion.span
                aria-hidden
                className="text-[17px] leading-none"
                animate={on && !still ? { scale: [1, 1.4, 0.92, 1], rotate: [0, -10, 6, 0] } : { scale: 1, rotate: 0 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
              >
                {x.emoji}
              </motion.span>
              <span className="sr-only sm:not-sr-only sm:text-[13px] sm:text-[var(--muted)] group-aria-pressed:text-inherit">{name}</span>
              <Count n={n} />
            </button>
          );
        })}
      </div>
      <div className="min-h-[20px] text-[13px] text-[var(--muted)]" aria-live="polite">
        {r.status === "loading" && <span>{tr.loading}</span>}
        {r.status === "error" && (
          <span>{tr.error} <button type="button" onClick={r.retry} className="underline underline-offset-2 hover:text-[var(--ink)]">{tr.retry}</button></span>
        )}
        {ready && (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {sum > 0 ? (
              <>
                <span className="font-medium text-[var(--ink)]">{count(tr, sum)}</span>
                {topR && <span>· {tr.popular}: <span aria-hidden>{topR.emoji}</span> {locale === "fr" ? topR.fr : topR.en}</span>}
              </>
            ) : (
              <span>{tr.first}</span>
            )}
            {r.mine && (
              <button type="button" onClick={() => react(target, null)} disabled={r.busy} className="underline underline-offset-2 hover:text-[var(--ink)]">
                {tr.remove}
              </button>
            )}
          </span>
        )}
        {r.error && <span role="alert" className="mt-1 block text-[#ff6b3d]">{r.error === "rate" ? tr.rate : tr.failed}</span>}
      </div>
    </section>
  );
}

/** Compact read-only summary for project cards: top reaction, total, "Most loved". Hidden while empty. */
export function ReactionSummary({ target, className = "", tone = "plain" }: { target: string; className?: string; tone?: "plain" | "glass" }) {
  const { t, locale } = useSite();
  const r = useReactions(target, !DEMO);
  if (DEMO || r.status !== "ready") return null;
  const sum = total(r.counts);
  if (!sum) return null;
  const top = topReaction(r.counts);
  const topR = top ? reactionOf(top) : null;
  // the most used reactions (two at most, ties included), never a reaction nobody chose
  const shown = REACTIONS.filter((x) => (r.counts[x.key] ?? 0) > 0).sort((a, b) => (r.counts[b.key] ?? 0) - (r.counts[a.key] ?? 0)).slice(0, 2);
  const label = `${count(t.reactions, sum)}${topR ? `, ${t.reactions.popular}: ${locale === "fr" ? topR.fr : topR.en}` : ""}${r.mostLoved ? `, ${t.reactions.mostLoved}` : ""}`;
  const glass = tone === "glass" ? "rounded-full bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] px-2.5 py-1 backdrop-blur" : "";
  return (
    <span className={`inline-flex items-center gap-2 text-[12px] font-medium ${className}`} aria-label={label} role="img">
      <span className={`inline-flex items-center gap-1 tabular-nums ${glass}`} aria-hidden>
        <span className="tracking-[-0.15em]">{shown.map((x) => x.emoji).join("")}</span><span className="ml-0.5">{sum}</span>
      </span>
      {r.mostLoved && <MostLovedBadge className={tone === "glass" ? "bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] backdrop-blur" : ""} />}
    </span>
  );
}
