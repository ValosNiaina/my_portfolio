/**
 * Background music. One engine for the whole tab, kept at module level so it
 * survives client-side navigation (the track never restarts between pages).
 *
 * - Enabled by default. Browsers do not allow sound before the visitor has
 *   interacted with the page, so the engine first tries to play, and if the
 *   browser refuses it waits ("armed") and starts on the visitor's first click,
 *   tap or key press anywhere on the page. It never bypasses that rule.
 * - A visitor who turns the music off is remembered on that browser
 *   (localStorage "vn-music" = "off") and is never played to again until they
 *   turn it back on.
 * - The track (public/audio/background.mp3) streams through one <audio>
 *   element routed into a Web Audio gain for a soft fade-in and a quick
 *   fade-out; it loops (the track fades out and in on its own).
 */
export type MusicState = "off" | "armed" | "loading" | "on" | "error";

const VOLUME = 0.3;     // master level: the track is mastered loud (-11.5 LUFS); keeps it in the background
const FADE_IN = 2.5;
const FADE_OUT = 0.35;  // short, so "off" is near-immediate
const PREF = "vn-music";
const SRC = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/audio/background.mp3`;
// events that count as a user activation in Chrome, Safari and Firefox
const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown", "click"] as const;

class AmbientEngine {
  state: MusicState = "off";
  private listeners = new Set<() => void>();
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private el: HTMLAudioElement | null = null;
  private stopTimer: number | null = null;
  private armed = false;

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getState = () => this.state;
  private set(s: MusicState) { this.state = s; this.listeners.forEach((fn) => fn()); }

  private setup() {
    if (this.el) return true;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    const el = new Audio();
    el.src = SRC;
    el.loop = true;
    el.preload = "auto";
    el.crossOrigin = "anonymous";
    el.setAttribute("playsinline", "");
    el.addEventListener("error", () => this.fail());
    this.el = el;
    if (AC) {
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0;
        this.ctx.createMediaElementSource(el).connect(this.master);
        this.master.connect(this.ctx.destination);
      } catch {
        this.ctx = null; this.master = null; // fall back to the element's own volume
      }
    }
    return true;
  }

  private fail() {
    this.disarm();
    this.el?.pause();
    this.set("error");
  }

  /** Called once by the music button: start now if the browser allows it, otherwise on the first interaction. */
  init() {
    if (this.armed || this.state !== "off" || this.pref() === "off") return;
    this.arm();
    // some browsers allow sound right away (e.g. a site the visitor often plays media on)
    void this.start(true);
  }

  private arm() {
    if (this.armed) return;
    this.armed = true;
    this.set("armed");
    GESTURES.forEach((e) => window.addEventListener(e, this.onGesture, { capture: true, passive: true }));
  }
  private disarm() {
    if (!this.armed) return;
    this.armed = false;
    GESTURES.forEach((e) => window.removeEventListener(e, this.onGesture, { capture: true }));
  }
  private onGesture = (e: Event) => {
    if (e instanceof KeyboardEvent && (e.key === "Escape" || e.metaKey || e.ctrlKey || e.altKey)) return;
    // the music button handles its own click (it may be the visitor turning the music off)
    if ((e.target as Element | null)?.closest?.(".music-toggle")) return;
    void this.start(false);
  };

  private async start(silentFail: boolean) {
    if (this.state === "on" || this.state === "loading") return;
    if (this.stopTimer) { clearTimeout(this.stopTimer); this.stopTimer = null; }
    if (!this.setup()) return this.fail();
    const wasArmed = this.armed;
    this.set("loading");
    try {
      // resume() and play() must both be called inside the gesture
      const resumed = this.ctx?.resume().catch(() => {});
      await this.el!.play();
      if (this.ctx) {
        // a context that is still not allowed to run would play silently: treat it as refused
        await Promise.race([resumed, new Promise((r) => setTimeout(r, 400))]);
        if (this.ctx.state !== "running") { this.el!.pause(); throw new DOMException("Audio not allowed yet", "NotAllowedError"); }
      }
    } catch (err) {
      if ((this.state as MusicState) !== "loading") return;
      // NotAllowedError = no interaction yet: keep waiting for one
      if (wasArmed && (err as DOMException)?.name === "NotAllowedError") { this.set("armed"); return; }
      if (silentFail) { this.set("armed"); return; }
      return this.fail();
    }
    if ((this.state as MusicState) !== "loading") { this.el!.pause(); return; } // turned off while loading
    this.disarm();
    this.fadeTo(VOLUME, FADE_IN);
    this.set("on");
  }

  private fadeTo(v: number, secs: number) {
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      const g = this.master.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(v, now + secs);
    } else if (this.el) {
      this.el.volume = v; // no Web Audio: no fade
    }
  }

  async on() {
    this.remember(true);
    if (!this.armed) this.arm();
    await this.start(false);
  }

  off() {
    this.remember(false);
    this.disarm();
    if (this.state === "error" || this.state === "armed") { this.set("off"); return; }
    if (this.state === "off") return;
    this.set("off");
    this.fadeTo(0, FADE_OUT);
    // pause after the fade so nothing keeps decoding; position is kept for the next "on"
    this.stopTimer = window.setTimeout(() => {
      this.el?.pause();
      this.ctx?.suspend().catch(() => {});
      this.stopTimer = null;
    }, FADE_OUT * 1000 + 60);
  }

  /** Button: armed (enabled but not yet audible) → start now; playing → off; off → on. */
  toggle() {
    if (this.state === "armed") return this.start(false);
    return this.state === "on" || this.state === "loading" ? this.off() : this.on();
  }

  private pref() { try { return localStorage.getItem(PREF); } catch { return null; } }
  private remember(on: boolean) { try { localStorage.setItem(PREF, on ? "on" : "off"); } catch {} }
}

let engine: AmbientEngine | null = null;
export function ambient() {
  if (!engine) {
    engine = new AmbientEngine();
    if (process.env.NODE_ENV !== "production") (window as unknown as { __ambient?: AmbientEngine }).__ambient = engine;
  }
  return engine;
}
