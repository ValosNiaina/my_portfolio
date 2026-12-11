/**
 * Visitor's choice about optional analytics, kept in this browser only.
 *  - "yes": a random pseudonymous id is kept (localStorage) so visits and
 *    clicks can be linked to a request the visitor later chooses to send.
 *  - "no" / not answered: no id, no click tracking (only anonymous,
 *    cookieless page counts).
 */
export type Consent = "yes" | "no" | null;
const KEY = "vn-consent";
const VID = "vn-vid";
const listeners = new Set<() => void>();

export function getConsent(): Consent {
  try { const v = localStorage.getItem(KEY); return v === "yes" || v === "no" ? v : null; } catch { return null; }
}

export function setConsent(v: "yes" | "no") {
  try {
    localStorage.setItem(KEY, v);
    if (v === "yes" && !localStorage.getItem(VID)) localStorage.setItem(VID, crypto.randomUUID());
    if (v === "no") localStorage.removeItem(VID);
  } catch {}
  listeners.forEach((fn) => fn());
}

/** The pseudonymous id, only when the visitor accepted. */
export function visitorId(): string | null {
  if (getConsent() !== "yes") return null;
  try { return localStorage.getItem(VID); } catch { return null; }
}

export function onConsentChange(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

/** Reopen the banner (footer "Privacy settings"). */
export function reopenConsent() {
  try { localStorage.removeItem(KEY); } catch {}
  listeners.forEach((fn) => fn());
}
