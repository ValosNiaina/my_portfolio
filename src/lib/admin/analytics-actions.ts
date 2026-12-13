"use server";
import { eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db, schema as s } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/audit";
import { LEAD_STATUSES } from "@/lib/leadStatus";


async function guard() {
  const a = await requireAdmin().catch(() => null);
  if (!a) throw new Error("Please sign in again.");
  return a;
}

export async function setLeadStatus(input: { id: number; status: string }) {
  const admin = await guard();
  const p = z.object({ id: z.number().int().positive(), status: z.enum(LEAD_STATUSES) }).safeParse(input);
  if (!p.success) return { ok: false as const, error: "Invalid status." };
  const o = await db().query.orders.findFirst({ where: eq(s.orders.id, p.data.id) });
  await db().update(s.orders).set({ leadStatus: p.data.status }).where(eq(s.orders.id, p.data.id));
  if (o) await logActivity({ actor: admin.email, module: "leads", action: "status", entityId: o.id, target: `${o.ref} · ${o.name}`, changes: [{ field: "leadStatus", from: o.leadStatus, to: p.data.status }] });
  revalidatePath("/admin/leads");
  return { ok: true as const };
}

/** Delete the activity of one visitor session key ("<visitor hash>:<n>") or of a consented id. */
export async function deleteVisitorData(input: { visitor?: string; vid?: string }) {
  const admin = await guard();
  const hex = /^[0-9a-f]{24}$/;
  const uuid = /^[0-9a-f-]{36}$/i;
  if (input.vid && uuid.test(input.vid)) {
    await db().delete(s.analyticsEvents).where(eq(s.analyticsEvents.vid, input.vid));
    await db().delete(s.analyticsPageviews).where(eq(s.analyticsPageviews.vid, input.vid));
    await db().update(s.orders).set({ visitorId: null }).where(eq(s.orders.visitorId, input.vid));
  }
  if (input.visitor && hex.test(input.visitor)) {
    const vids = (await db().selectDistinct({ v: s.analyticsPageviews.vid }).from(s.analyticsPageviews).where(eq(s.analyticsPageviews.visitor, input.visitor))).map((r) => r.v).filter(Boolean) as string[];
    if (vids.length) await db().delete(s.analyticsEvents).where(inArray(s.analyticsEvents.vid, vids));
    await db().delete(s.analyticsPageviews).where(eq(s.analyticsPageviews.visitor, input.visitor));
  }
  await logActivity({ actor: admin.email, module: "analytics", action: "delete_visitor", target: "One visitor's activity" });
  revalidatePath("/admin/activity");
  return { ok: true as const, message: "Visitor data deleted." };
}

export async function deleteAllAnalytics() {
  const admin = await guard();
  await db().execute(sql`truncate analytics_events, analytics_pageviews`);
  await db().update(s.orders).set({ visitorId: null });
  await logActivity({ actor: admin.email, module: "analytics", action: "delete_all", target: "All visitor statistics" });
  revalidatePath("/admin/activity");
  return { ok: true as const, message: "All visitor statistics were deleted." };
}
