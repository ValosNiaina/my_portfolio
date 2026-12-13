/**
 * Call booking: slot grid. Pure, so the server (the only source of truth) and
 * tests share it. Opening hours are in Madagascar time (UTC+3 all year, no
 * daylight saving); slots are returned as UTC ISO strings.
 */
import type { BookingSettings, BookingWindow } from "@/content/defaults";

export const MG_OFFSET_MIN = 180;
export const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMin = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

/** Madagascar calendar date (YYYY-MM-DD) of a UTC instant. */
export const mgDate = (ms: number) => new Date(ms + MG_OFFSET_MIN * 60_000).toISOString().slice(0, 10);

/** Windows of one weekday, cleaned: valid times, start < end, sorted, no overlaps. */
export function cleanWindows(list: BookingWindow[] = []) {
  const ok = list.filter((w) => HHMM.test(w.start) && HHMM.test(w.end) && toMin(w.start) < toMin(w.end)).sort((a, b) => toMin(a.start) - toMin(b.start));
  return ok.filter((w, i) => i === 0 || toMin(w.start) >= toMin(ok[i - 1].end));
}

export type Busy = { start: number; end: number };

/** Free slot starts (UTC ISO), earliest first. */
export function computeSlots(cfg: BookingSettings, busy: Busy[], now = Date.now()): string[] {
  const dur = cfg.duration, gap = cfg.buffer;
  if (!cfg.enabled || dur < 10) return [];
  const earliest = now + cfg.noticeHours * 3600_000;
  const blocked = new Set(cfg.blocked);
  const out: string[] = [];
  const [y, m, d] = mgDate(now).split("-").map(Number);
  for (let k = 0; k <= cfg.daysAhead; k++) {
    const day = new Date(Date.UTC(y, m - 1, d + k));
    const date = day.toISOString().slice(0, 10);
    if (blocked.has(date)) continue;
    const wd = String(day.getUTCDay() || 7);
    for (const w of cleanWindows(cfg.hours[wd])) {
      for (let t = toMin(w.start); t + dur <= toMin(w.end); t += dur + gap) {
        const start = day.getTime() + (t - MG_OFFSET_MIN) * 60_000;
        const end = start + dur * 60_000;
        if (start < earliest) continue;
        if (busy.some((b) => start < b.end + gap * 60_000 && b.start < end + gap * 60_000)) continue;
        out.push(new Date(start).toISOString());
      }
    }
  }
  return out;
}

/** Has the owner set at least one opening window? */
export const hasHours = (cfg: BookingSettings) => Object.values(cfg.hours ?? {}).some((l) => cleanWindows(l).length > 0);
