"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { refreshAdmin, refreshPublicSite } from "@/lib/revalidate";
import { promoStatus } from "@/lib/pricing-core";
import { adminAction, userError } from "./action";
import { auditNote, changesBetween } from "@/lib/audit";
import { adminT } from "./i18n-server";

const done = () => { refreshPublicSite(); refreshAdmin(); };
const ids = z.array(z.number().int().positive()).max(1000);

const promotionInput = z.object({
  id: z.number().int().nullable(),
  name: z.string().trim().min(1, "Required.").max(80),
  descriptionEn: z.string().trim().max(200), descriptionFr: z.string().trim().max(200),
  discountPct: z.number({ message: "Enter a whole number from 1 to 100." }).int("Enter a whole number from 1 to 100.").min(1, "Enter a whole number from 1 to 100.").max(100, "Enter a whole number from 1 to 100."),
  // ISO 8601 with offset, built in the browser from the admin's local date and time
  startsAt: z.iso.datetime({ offset: true, message: "Choose a start date and time." }),
  endsAt: z.iso.datetime({ offset: true, message: "Choose an end date and time." }),
  market: z.enum(["all", "mg", "intl"]),
  allServices: z.boolean(), serviceIds: ids, subcategoryIds: ids,
  state: z.enum(["draft", "on", "off"]),
  priority: z.number().int().min(0).max(100),
  showEndDate: z.boolean(),
}).refine((v) => new Date(v.endsAt) > new Date(v.startsAt), { path: ["endsAt"], message: "The end must be after the start." })
  .refine((v) => v.allServices || v.serviceIds.length + v.subcategoryIds.length > 0, { path: ["serviceIds"], message: "Choose the services this promotion applies to." });

type Coverage = { allServices: boolean; serviceIds: number[]; subcategoryIds: number[] };

/** Service ids a promotion covers, from the current catalogue. */
function covered(p: Coverage, svcs: { id: number; subcategoryId: number | null }[]) {
  return new Set(svcs.filter((v) => p.allServices || p.serviceIds.includes(v.id) || (v.subcategoryId != null && p.subcategoryIds.includes(v.subcategoryId))).map((v) => v.id));
}

/**
 * Two enabled promotions may not cover the same service, in the same market,
 * at the same time, with the same priority: the site could not tell which
 * one applies. Different priorities are fine (the higher one wins, no stacking).
 */
async function checkConflicts(p: z.output<typeof promotionInput>) {
  if (p.state !== "on") return;
  const d = db();
  const [others, svcs] = await Promise.all([
    d.select().from(s.promotions).where(eq(s.promotions.state, "on")),
    d.select({ id: s.services.id, subcategoryId: s.services.subcategoryId }).from(s.services),
  ]);
  const start = new Date(p.startsAt), end = new Date(p.endsAt);
  const mine = covered(p, svcs);
  for (const o of others) {
    if (o.id === p.id || o.priority !== p.priority) continue;
    if (promoStatus(o) === "expired") continue;
    if (!(start < o.endsAt && o.startsAt < end)) continue; // periods don't overlap
    if (p.market !== "all" && o.market !== "all" && p.market !== o.market) continue;
    const theirs = covered(o, svcs);
    if (![...mine].some((x) => theirs.has(x))) continue;
    const t = await adminT();
    throw userError(t("This overlaps with “{name}” (same services, market and dates, same priority). Change the dates, the services or the market, or give one of them a higher priority.", { name: o.name }));
  }
}

export const savePromotion = adminAction(promotionInput, async ({ id, ...v }) => {
  await checkConflicts({ id, ...v });
  const values = {
    ...v, startsAt: new Date(v.startsAt), endsAt: new Date(v.endsAt),
    serviceIds: v.allServices ? [] : [...new Set(v.serviceIds)], subcategoryIds: v.allServices ? [] : [...new Set(v.subcategoryIds)],
    updatedAt: new Date(),
  };
  const d = db();
  if (id) {
    const before = await d.query.promotions.findFirst({ where: eq(s.promotions.id, id) });
    const r = await d.update(s.promotions).set(values).where(eq(s.promotions.id, id)).returning({ id: s.promotions.id });
    if (!r.length) throw userError("This promotion no longer exists.");
    const { updatedAt: _u, ...compared } = values; void _u;
    auditNote({ target: v.name, changes: changesBetween(before, compared) });
  } else {
    const [row] = await d.insert(s.promotions).values(values).returning({ id: s.promotions.id });
    auditNote({ entityId: row.id, target: v.name });
  }
  done();
}, { module: "promotions", action: (i) => (i.id ? "update" : "create") });

/** Activate (state "on": runs between its dates), deactivate ("off") or put back to draft. */
export const setPromotionState = adminAction(z.object({ id: z.number().int(), state: z.enum(["draft", "on", "off"]) }), async ({ id, state }) => {
  const d = db();
  const p = await d.query.promotions.findFirst({ where: eq(s.promotions.id, id) });
  if (!p) throw userError("This promotion no longer exists.");
  await checkConflicts({
    id, name: p.name, descriptionEn: p.descriptionEn, descriptionFr: p.descriptionFr, discountPct: p.discountPct,
    startsAt: p.startsAt.toISOString(), endsAt: p.endsAt.toISOString(), market: p.market as "all" | "mg" | "intl",
    allServices: p.allServices, serviceIds: p.serviceIds, subcategoryIds: p.subcategoryIds, state, priority: p.priority, showEndDate: p.showEndDate,
  });
  await d.update(s.promotions).set({ state, updatedAt: new Date() }).where(eq(s.promotions.id, id));
  auditNote({ target: p.name, changes: [{ field: "state", from: p.state, to: state }] });
  done();
}, { module: "promotions", action: (i) => (i.state === "on" ? "activate" : i.state === "off" ? "deactivate" : "draft") });

export const deletePromotion = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const [row] = await db().delete(s.promotions).where(eq(s.promotions.id, id)).returning({ n: s.promotions.name });
  auditNote({ target: row?.n });
  done();
}, { module: "promotions", action: "delete" });
