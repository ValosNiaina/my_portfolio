"use server";
import { eq, inArray } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

/** Removes one reaction (invalid or abusive); recorded in the history. */
export async function removeReaction(id: number) {
  const admin = await requireAdmin();
  if (!Number.isInteger(id)) return { ok: false as const, error: "Invalid id." };
  const [r] = await db().select().from(s.reactions).where(eq(s.reactions.id, id));
  if (!r) return { ok: false as const, error: "This reaction no longer exists." };
  await db().transaction(async (tx) => {
    await tx.delete(s.reactions).where(eq(s.reactions.id, id));
    await tx.insert(s.reactionEvents).values({ target: r.target, visitor: r.visitor, action: "admin_remove", prevType: r.type, ipHash: r.ipHash, reason: "admin" });
  });
  await logActivity({ actor: admin.email, module: "reactions", action: "delete", entityId: id, target: `${r.type} · ${r.target}` });
  return { ok: true as const };
}

/** Removes every reaction coming from one network (keyed hash of an IP address). */
export async function removeNetwork(ipHash: string) {
  const admin = await requireAdmin();
  if (!/^[0-9a-f]{16}$/.test(ipHash)) return { ok: false as const, error: "Invalid network." };
  const list = await db().select().from(s.reactions).where(eq(s.reactions.ipHash, ipHash));
  if (!list.length) return { ok: true as const, removed: 0 };
  await db().transaction(async (tx) => {
    await tx.delete(s.reactions).where(inArray(s.reactions.id, list.map((r) => r.id)));
    await tx.insert(s.reactionEvents).values(list.map((r) => ({ target: r.target, visitor: r.visitor, action: "admin_remove", prevType: r.type, ipHash, reason: "network" })));
  });
  await logActivity({ actor: admin.email, module: "reactions", action: "delete_network", target: `${list.length} reactions from one network` });
  return { ok: true as const, removed: list.length };
}
