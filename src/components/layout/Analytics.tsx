"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { getConsent, onConsentChange, visitorId } from "@/lib/consent";

/**
 * Cookieless page-view tracking for the public site (first-party, stored in
 * our own database). One "pv" per page (client-side navigation included),
 * then "hb" beacons with the visible/engaged time while the tab is open.
 * Nothing is stored in the browser. Disabled for the static demo and when the
 * visitor sends Do Not Track / Global Privacy Control.
 */
const HEARTBEAT = 30_000;

function send(payload: object) {
  const body = JSON.stringify(payload);
  const url = "/api/collect";
  try {
    // text/plain keeps it a "simple" request (no preflight); keepalive survives page unload
    fetch(url, { method: "POST", body, keepalive: true, headers: { "Content-Type": "text/plain" }, credentials: "same-origin" }).catch(() => {});
  } catch {}
}

const optedOut = () => {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean; doNotTrack?: string };
  return n.globalPrivacyControl === true || n.doNotTrack === "1";
};

// module-level, so a layout remount (e.g. switching language) is not a new visit
const state: { last: string | null; first: boolean } = { last: null, first: true };
const view: { current: { id: string; engaged: number; since: number | null } | null } = { current: null };

export function Analytics() {
  const path = usePathname();

  // engaged time: counts only while the tab is visible
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_DEMO === "1" || optedOut()) return;
    const flush = () => {
      const v = view.current;
      if (!v) return;
      const now = performance.now();
      const ms = v.engaged + (v.since != null ? now - v.since : 0);
      send({ t: "hb", id: v.id, ms: Math.round(ms), vid: visitorId() ?? undefined });
    };
    const onVis = () => {
      const v = view.current;
      if (!v) return;
      if (document.visibilityState === "hidden") {
        if (v.since != null) { v.engaged += performance.now() - v.since; v.since = null; }
        flush();
      } else if (v.since == null) v.since = performance.now();
    };
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") flush(); }, HEARTBEAT);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pagehide", flush); };
  }, []);

  // one page view per distinct path (guards against double effects)
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_DEMO === "1" || optedOut()) return;
    if (!path || state.last === path) return;
    const start = () => {
      // close the previous view with its final engaged time
      const prev = view.current;
      if (prev) {
        const ms = prev.engaged + (prev.since != null ? performance.now() - prev.since : 0);
        send({ t: "hb", id: prev.id, ms: Math.round(ms), vid: visitorId() ?? undefined });
      }
      state.last = path;
      const id = crypto.randomUUID();
      view.current = { id, engaged: 0, since: document.visibilityState === "visible" ? performance.now() : null };
      const params = new URLSearchParams(location.search);
      send({
        t: "pv", id, path, vid: visitorId() ?? undefined,
        ref: state.first ? document.referrer || undefined : undefined,
        utm: params.get("utm_source") || params.get("ref") || undefined,
        nav: !state.first,
      });
      state.first = false;
    };
    const d = document as Document & { prerendering?: boolean };
    if (d.prerendering) document.addEventListener("prerenderingchange", start, { once: true });
    else start();
  }, [path]);

  // interactions: only for visitors who accepted analytics
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_DEMO === "1") return;
    const onClick = (e: MouseEvent) => {
      const vid = visitorId();
      const v = view.current;
      if (!vid || !v || optedOut()) return;
      const el = (e.target as Element | null)?.closest("a, button") as HTMLAnchorElement | HTMLButtonElement | null;
      if (!el || el.closest("[data-no-track]")) return;
      const href = el instanceof HTMLAnchorElement ? el.getAttribute("href") ?? "" : "";
      const text = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim();
      const kind = /\/order\b/.test(href) ? "Order a service"
        : /\/contact\b/.test(href) ? "Contact"
        : href.startsWith("mailto:") ? "Email"
        : /wa\.me|whatsapp/i.test(href) ? "WhatsApp"
        : /upwork\.com/i.test(href) ? "Upwork"
        : /linkedin\.com/i.test(href) ? "LinkedIn"
        : el.hasAttribute("data-track") ? el.getAttribute("data-track") : null;
      if (!kind) return; // only meaningful calls to action, not every click
      send({ t: "ev", id: v.id, vid, type: "click", label: text ? `${kind}: ${text.slice(0, 50)}` : kind, target: href.slice(0, 200) || undefined, path: location.pathname });
    };
    document.addEventListener("click", onClick, { capture: true });
    // when the visitor accepts on this page, attach the id to the current view
    const off = onConsentChange(() => {
      const v = view.current;
      if (v && getConsent() === "yes") send({ t: "hb", id: v.id, ms: 0, vid: visitorId() ?? undefined });
    });
    return () => { document.removeEventListener("click", onClick, { capture: true }); off(); };
  }, []);

  return null;
}

/** Record which service a consented visitor showed interest in (order form). */
export function trackInterest(label: string) {
  const vid = visitorId();
  const v = view.current;
  if (!vid || !v || process.env.NEXT_PUBLIC_DEMO === "1") return;
  send({ t: "ev", id: v.id, vid, type: "service_interest", label, path: location.pathname });
}
