import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { lt } from "drizzle-orm";
import { db, hasDb, schema as s } from "@/db";
import { clientIp } from "@/lib/ratelimit";
import { keyed } from "@/lib/reactions/server";

export type Change = { field: string; from: unknown; to: unknown };
export type AuditEntry = { module: string; action: string; target?: string; entityId?: string | number | null; changes?: Change[] | null; actor?: string };

/** What a dashboard action records; `action` may depend on the input (e.g. create vs update). */
export type AuditMeta<I> = { module: string; action: string | ((input: I) => string) };

const KEEP_MONTHS = 12;
const SECRET_FIELD = /password|hash|token|secret|apikey|api_key/i;
/** bookkeeping fields that say nothing to a person */
const NOISE_FIELD = /^(updatedAt|createdAt|sort|id|photoKey|logoKey|key|logoWidth|logoHeight)$/;
const ctx = new AsyncLocalStorage<Partial<AuditEntry>>();

/** Inside a logged dashboard action: add the item's name, its id, the fields that changed, or a more precise action. */
export function auditNote(p: Partial<Omit<AuditEntry, "actor" | "module">>) {
  const c = ctx.getStore();
  if (c) Object.assign(c, Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)));
}

export const runWithAudit = <T,>(seed: Partial<AuditEntry>, fn: () => Promise<T>) => ctx.run({ ...seed }, async () => {
  const out = await fn();
  return { out, note: ctx.getStore() ?? {} };
});

const short = (v: unknown): unknown => {
  if (v == null || typeof v === "number" || typeof v === "boolean") return v ?? null;
  const str = typeof v === "string" ? v : JSON.stringify(v);
  return str.length > 160 ? str.slice(0, 157) + "…" : str;
};
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Fields whose value differs (only the keys of `after`, or `fields` when given). Secrets are never included. */
export function changesBetween(before: Record<string, unknown> | null | undefined, after: Record<string, unknown>, fields?: string[]): Change[] {
  const keys = fields ?? Object.keys(after);
  const out: Change[] = [];
  for (const k of keys) {
    if (SECRET_FIELD.test(k) || NOISE_FIELD.test(k) || !(k in after)) continue;
    const from = before?.[k], to = after[k];
    if (before && same(from, to)) continue;
    out.push({ field: k, from: before ? short(from) : null, to: short(to) });
  }
  return out.slice(0, 40);
}

/** Write one line. Never throws: the log must never block the change it records. */
export async function logActivity(e: AuditEntry) {
  if (!hasDb()) return;
  try {
    const ip = await clientIp().catch(() => "unknown");
    await db().insert(s.auditLog).values({
      actor: e.actor ?? "", module: e.module, action: e.action,
      entityId: e.entityId == null ? null : String(e.entityId),
      target: (e.target ?? "").slice(0, 200),
      changes: e.changes?.length ? e.changes : null,
      ipHash: ip === "unknown" ? null : await keyed("audit:" + ip, 16),
    });
    // keep 12 months (indexed on ts, cheap)
    await db().delete(s.auditLog).where(lt(s.auditLog.ts, new Date(Date.now() - KEEP_MONTHS * 31 * 86400_000)));
  } catch (err) {
    console.error("[audit] could not write", err);
  }
}
