"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useSyncExternalStore } from "react";
import { useSite } from "@/components/providers/SiteProvider";
import { ambient, type MusicState } from "@/lib/audio/ambient";

const subscribe = (fn: () => void) => ambient().subscribe(fn);
const getState = () => ambient().getState();
const getServer = (): MusicState => "off";

/** Minimal speaker button that turns the ambient soundtrack on and off. */
export function MusicToggle({ className = "" }: { className?: string }) {
  const { t } = useSite();
  const state = useSyncExternalStore(subscribe, getState, getServer);
  // music is on by default: it starts as soon as the browser allows it (first click, tap or key)
  useEffect(() => { ambient().init(); }, []);
  const on = state === "on" || state === "loading" || state === "armed";
  const label = state === "error" ? t.header.music.error : state === "on" || state === "loading" ? t.header.music.disable : t.header.music.enable;
  return (
    <button
      type="button"
      onClick={() => ambient().toggle()}
      aria-pressed={on}
      aria-label={label}
      className={`music-toggle group relative grid place-items-center h-10 w-10 rounded-full border border-current/30 hover:border-current transition-colors ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={on ? "on" : "off"}
          className="grid place-items-center"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.7 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        >
          {on ? <SpeakerOn loading={state !== "on"} /> : <SpeakerOff />}
        </motion.span>
      </AnimatePresence>
      <span role="tooltip" className="music-tip pointer-events-none absolute top-full mt-2 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-medium tracking-[0.02em] opacity-0 translate-y-[-4px] transition-[opacity,transform] duration-300 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0">
        {label}
      </span>
      <span className="sr-only" aria-live="polite">{state === "error" ? t.header.music.error : ""}</span>
    </button>
  );
}

const Body = () => <path d="M3 9.5h3.2L11 5.5v13l-4.8-4H3z" fill="currentColor" stroke="none" />;

function SpeakerOff() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
      <Body />
      <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
    </svg>
  );
}

function SpeakerOn({ loading }: { loading: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden className={loading ? "opacity-60" : ""}>
      <Body />
      <path className="music-wave" style={{ animationDelay: "0s" }} d="M14.5 9.2a4 4 0 0 1 0 5.6" />
      <path className="music-wave" style={{ animationDelay: "0.25s" }} d="M17 6.8a7.4 7.4 0 0 1 0 10.4" />
      <path className="music-wave" style={{ animationDelay: "0.5s" }} d="M19.5 4.5a10.6 10.6 0 0 1 0 15" />
    </svg>
  );
}
