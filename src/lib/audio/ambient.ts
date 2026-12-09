/**
 * Background ambient music. One engine for the whole tab, kept at module
 * level so it survives client-side navigation (the soundtrack never restarts
 * when moving between pages).
 *
 * - Off by default; starts only from the visitor's click (never autoplays).
 * - Streams through two <audio> elements routed into Web Audio gains: the file
 *   is an 88 s seamless loop plus 4 s of its own continuation, and the two
 *   copies cross-fade on identical material, so there is no audible seam.
 * - Fade-in on start, fast fade-out on stop, then the elements pause (no CPU).
 */
export type MusicState = "off" | "loading" | "on" | "error";

const LOOP = 88;        // seconds of the seamless loop
const XFADE = 2;        // cross-fade between the two copies, seconds
const VOLUME = 0.55;    // master level (the track itself is mastered quietly)
const FADE_IN = 2.5;
const FADE_OUT = 0.35;  // short, so "off" is near-immediate
const PREF = "vn-music";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

type Voice = { el: HTMLAudioElement; gain: GainNode };

class AmbientEngine {
  state: MusicState = "off";
  private listeners = new Set<() => void>();
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private voices: Voice[] = [];
  private active = 0;
  private timer: number | null = null;
  private stopTimer: number | null = null;
  private swapping = false;

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  getState = () => this.state;
  private set(s: MusicState) { this.state = s; this.listeners.forEach((fn) => fn()); }

  private src() {
    const probe = document.createElement("audio");
    return probe.canPlayType('audio/ogg; codecs="opus"') ? `${base}/audio/ambient.ogg` : `${base}/audio/ambient.mp3`;
  }

  private setup() {
    if (this.ctx) return true;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    const src = this.src();
    this.voices = [0, 1].map((i) => {
      const el = new Audio();
      el.src = src;
      el.preload = i === 0 ? "auto" : "none";
      el.crossOrigin = "anonymous";
      const gain = this.ctx!.createGain();
      gain.gain.value = i === 0 ? 1 : 0;
      this.ctx!.createMediaElementSource(el).connect(gain);
      gain.connect(this.master!);
      el.addEventListener("error", () => this.fail());
      // safety net if timers were throttled (background tab): continue on the other copy
      el.addEventListener("ended", () => { if (this.state === "on" && i === this.active) this.swap(LOOP + (el.duration ? el.duration - LOOP : 4)); });
      return { el, gain };
    });
    return true;
  }

  private fail() {
    this.stopLoop();
    this.voices.forEach((v) => v.el.pause());
    this.set("error");
  }

  async on() {
    if (this.state === "on" || this.state === "loading") return;
    if (this.stopTimer) { clearTimeout(this.stopTimer); this.stopTimer = null; }
    if (!this.setup()) return this.fail();
    this.set("loading");
    try {
      await this.ctx!.resume();
      const v = this.voices[this.active];
      await v.el.play();
    } catch {
      return this.fail();
    }
    if ((this.state as MusicState) !== "loading") { this.voices[this.active].el.pause(); return; } // turned off while loading
    const now = this.ctx!.currentTime;
    const g = this.master!.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(VOLUME, now + FADE_IN);
    this.voices[1 - this.active].el.preload = "auto";
    this.startLoop();
    this.set("on");
    this.remember(true);
  }

  off() {
    if (this.state === "error") { this.set("off"); return; }
    if (this.state === "off") return;
    this.remember(false);
    this.set("off");
    this.stopLoop();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const g = this.master.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + FADE_OUT);
    // pause after the fade so nothing keeps decoding; position is kept for the next "on"
    this.stopTimer = window.setTimeout(() => {
      this.voices.forEach((v) => v.el.pause());
      this.ctx?.suspend().catch(() => {});
      this.stopTimer = null;
    }, FADE_OUT * 1000 + 60);
  }

  toggle() { return this.state === "on" || this.state === "loading" ? this.off() : this.on(); }

  private startLoop() {
    if (this.timer) return;
    this.timer = window.setInterval(() => {
      const cur = this.voices[this.active];
      if (!this.swapping && cur.el.currentTime >= LOOP) this.swap(cur.el.currentTime);
    }, 200);
  }
  private stopLoop() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }

  /** Start the other copy at the same musical position and cross-fade to it. */
  private swap(at: number) {
    if (!this.ctx || this.swapping) return;
    this.swapping = true;
    const from = this.voices[this.active];
    const to = this.voices[1 - this.active];
    to.el.currentTime = Math.max(0, at - LOOP);
    to.el.play().then(() => {
      const now = this.ctx!.currentTime;
      from.gain.gain.cancelScheduledValues(now);
      from.gain.gain.setValueAtTime(1, now);
      from.gain.gain.linearRampToValueAtTime(0, now + XFADE);
      to.gain.gain.cancelScheduledValues(now);
      to.gain.gain.setValueAtTime(0, now);
      to.gain.gain.linearRampToValueAtTime(1, now + XFADE);
      this.active = 1 - this.active;
      window.setTimeout(() => {
        from.el.pause();
        from.el.currentTime = 0;
        this.swapping = false;
      }, XFADE * 1000 + 100);
    }).catch(() => { this.swapping = false; this.fail(); });
  }

  private remember(on: boolean) { try { sessionStorage.setItem(PREF, on ? "on" : "off"); } catch {} }
}

let engine: AmbientEngine | null = null;
export function ambient() {
  if (!engine) {
    engine = new AmbientEngine();
    if (process.env.NODE_ENV !== "production") (window as unknown as { __ambient?: AmbientEngine }).__ambient = engine;
  }
  return engine;
}
