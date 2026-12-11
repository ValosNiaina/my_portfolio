"use client";
import { useEffect, useSyncExternalStore } from "react";
import type { Counts, ReactionType } from "./types";

/**
 * Browser-side reactions store. One batched request loads the counts of every
 * reaction widget on the page; changes update the counts in place (optimistic,
 * rolled back if the server refuses).
 *
 * The random id in localStorage ("vn-rid") is created only when the visitor
 * reacts. It is only used so they can change or remove their own reaction.
 */
export type Entry = { status: "loading" | "ready" | "error"; counts: Counts; mine: ReactionType | null; error?: string; busy?: boolean };
const RID = "vn-rid";
const EMPTY: Entry = { status: "loading", counts: {}, mine: null };

const entries = new Map<string, Entry>();
let mostLoved: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const set = (t: string, e: Entry) => { entries.set(t, e); emit(); };

let memRid: string | null = null;
function rid(create: boolean): string | null {
  try {
    const v = localStorage.getItem(RID);
    if (v || !create) return v;
    const n = crypto.randomUUID();
    localStorage.setItem(RID, n);
    return n;
  } catch {
    if (!memRid && create) memRid = crypto.randomUUID();
    return memRid;
  }
}

let queue = new Set<string>();
let timer: ReturnType<typeof setTimeout> | null = null;
function load(target: string, force = false) {
  const e = entries.get(target);
  if (e && !force && e.status !== "error") return;
  if (!e || force) set(target, { ...(e ?? EMPTY), status: e?.status === "ready" ? "ready" : "loading", error: undefined });
  queue.add(target);
  if (!timer) timer = setTimeout(flush, 30);
}
async function flush() {
  timer = null;
  const list = [...queue];
  queue = new Set();
  if (!list.length) return;
  const r = rid(false);
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/reactions?t=${encodeURIComponent(list.join(","))}`, { headers: r ? { "x-reactor": r } : {}, cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const j = (await res.json()) as { counts: Record<string, Counts>; mine: Record<string, ReactionType>; mostLoved: string | null };
    mostLoved = j.mostLoved;
    for (const t of list) entries.set(t, { status: "ready", counts: j.counts[t] ?? {}, mine: j.mine[t] ?? null });
  } catch {
    for (const t of list) entries.set(t, { ...(entries.get(t) ?? EMPTY), status: "error" });
  }
  emit();
}

const ERRORS = { rate: "rate", network: "rate", failed: "failed" } as const;

export async function react(target: string, type: ReactionType | null) {
  const e = entries.get(target);
  if (!e || e.status !== "ready" || e.busy) return;
  // optimistic update
  const counts = { ...e.counts };
  if (e.mine) counts[e.mine] = Math.max(0, (counts[e.mine] ?? 0) - 1);
  if (type) counts[type] = (counts[type] ?? 0) + 1;
  set(target, { ...e, counts, mine: type, busy: true, error: undefined });
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/api/reactions`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ target, type, rid: rid(true) }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(ERRORS[(j.error as keyof typeof ERRORS)] ?? "failed");
    mostLoved = j.mostLoved ?? null;
    set(target, { status: "ready", counts: j.counts ?? {}, mine: j.mine ?? null });
  } catch (err) {
    set(target, { ...e, busy: false, error: (err as Error).message === "rate" ? "rate" : "failed" }); // roll back
  }
}

const subscribe = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); };

export function useReactions(target: string, enabled = true) {
  const entry = useSyncExternalStore(subscribe, () => entries.get(target) ?? EMPTY, () => EMPTY);
  const top = useSyncExternalStore(subscribe, () => mostLoved, () => null);
  useEffect(() => { if (enabled) load(target); }, [target, enabled]);
  return { ...entry, mostLoved: top === target, retry: () => load(target, true) };
}
