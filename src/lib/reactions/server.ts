import "server-only";
import { createHmac } from "node:crypto";
import { and, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { secret } from "@/lib/analytics/secret";
import { MOST_LOVED_MIN, type Counts, type ReactionType } from "./types";

export const keyed = async (v: string, len: number) => createHmac("sha256", await secret()).update(v).digest("hex").slice(0, len);

const rows = async <T,>(q: ReturnType<typeof sql>) => (await db().execute(q)) as unknown as T[];

/** Counts per target and type, the visitor's own reactions, and the most loved project. */
export async function publicCounts(targets: string[], visitor: string | null) {
  const d = db();
  const [agg, mine, top] = await Promise.all([
    targets.length
      ? d.select({ target: s.reactions.target, type: s.reactions.type, n: sql<number>`count(*)::int` })
          .from(s.reactions).where(inArray(s.reactions.target, targets)).groupBy(s.reactions.target, s.reactions.type)
      : Promise.resolve([]),
    visitor && targets.length
      ? d.select({ target: s.reactions.target, type: s.reactions.type }).from(s.reactions)
          .where(and(eq(s.reactions.visitor, visitor), inArray(s.reactions.target, targets)))
      : Promise.resolve([]),
    mostLoved(),
  ]);
  const counts: Record<string, Counts> = Object.fromEntries(targets.map((t) => [t, {}]));
  for (const r of agg) counts[r.target][r.type as ReactionType] = r.n;
  return { counts, mine: Object.fromEntries(mine.map((m) => [m.target, m.type])) as Record<string, ReactionType>, mostLoved: top };
}

/** The published project with the most reactions, if it has a clear lead and enough of them. */
export async function mostLoved(): Promise<string | null> {
  const r = await rows<{ target: string; n: number }>(sql`
    select r.target, count(*)::int as n from reactions r
    join projects p on r.target = 'project:' || p.id and p.status = 'published'
    group by r.target order by n desc limit 2`);
  if (!r[0] || r[0].n < MOST_LOVED_MIN || (r[1] && r[1].n === r[0].n)) return null;
  return r[0].target;
}

export async function targetExists(target: string) {
  if (target === "profile") return true;
  const id = Number(target.slice("project:".length));
  const [p] = await db().select({ id: s.projects.id }).from(s.projects).where(and(eq(s.projects.id, id), eq(s.projects.status, "published")));
  return Boolean(p);
}

/** Abuse limits (per network = keyed hash of the IP, per visitor id). */
export const LIMITS = {
  perNetwork10Min: 40,          // reaction actions from one network in 10 minutes
  perVisitor10Min: 25,          // actions from one browser in 10 minutes
  visitorsPerNetworkItemDay: 6, // different browsers on one network reacting to the same item in 24 h
};

export async function abuseCheck(target: string, visitor: string, ipHash: string): Promise<null | "rate" | "network"> {
  const since10 = new Date(Date.now() - 10 * 60_000);
  const since24 = new Date(Date.now() - 86_400_000);
  const e = s.reactionEvents;
  const [[net], [vis], [crowd]] = await Promise.all([
    db().select({ n: sql<number>`count(*)::int` }).from(e).where(and(eq(e.ipHash, ipHash), gt(e.ts, since10))),
    db().select({ n: sql<number>`count(*)::int` }).from(e).where(and(eq(e.visitor, visitor), gt(e.ts, since10))),
    db().select({ n: sql<number>`count(distinct ${s.reactions.visitor})::int` }).from(s.reactions)
      .where(and(eq(s.reactions.target, target), eq(s.reactions.ipHash, ipHash), gt(s.reactions.updatedAt, since24), sql`${s.reactions.visitor} <> ${visitor}`)),
  ]);
  if (net.n >= LIMITS.perNetwork10Min || vis.n >= LIMITS.perVisitor10Min) return "rate";
  if (crowd.n >= LIMITS.visitorsPerNetworkItemDay) return "network";
  return null;
}

/** Sets, changes or removes (type = null) the visitor's single reaction on an item. */
export async function applyReaction(target: string, visitor: string, type: ReactionType | null, ipHash: string) {
  return db().transaction(async (tx) => {
    const [prev] = await tx.select().from(s.reactions).where(and(eq(s.reactions.target, target), eq(s.reactions.visitor, visitor))).for("update");
    if (type === null) {
      if (!prev) return "noop" as const;
      await tx.delete(s.reactions).where(eq(s.reactions.id, prev.id));
      await tx.insert(s.reactionEvents).values({ target, visitor, action: "remove", type: null, prevType: prev.type, ipHash });
      return "remove" as const;
    }
    if (prev?.type === type) return "noop" as const;
    // the unique index (target, visitor) makes duplicates impossible even with parallel requests
    await tx.insert(s.reactions).values({ target, visitor, type, ipHash })
      .onConflictDoUpdate({ target: [s.reactions.target, s.reactions.visitor], set: { type, ipHash, updatedAt: new Date() } });
    const action = prev ? "change" : "add";
    await tx.insert(s.reactionEvents).values({ target, visitor, action, type, prevType: prev?.type ?? null, ipHash });
    return action;
  });
}

export async function logBlocked(target: string, visitor: string, ipHash: string, reason: string, type: string | null) {
  await db().insert(s.reactionEvents).values({ target, visitor, action: "blocked", type, ipHash, reason });
}

/** Retention: history kept about 13 months; network hashes cleared after 90 days. */
export async function prune() {
  await db().delete(s.reactionEvents).where(lt(s.reactionEvents.ts, new Date(Date.now() - 400 * 86_400_000)));
  const old = new Date(Date.now() - 90 * 86_400_000);
  await db().update(s.reactions).set({ ipHash: null }).where(lt(s.reactions.updatedAt, old));
  await db().update(s.reactionEvents).set({ ipHash: null }).where(lt(s.reactionEvents.ts, old));
}
