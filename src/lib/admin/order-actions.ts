"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { adminAction } from "./action";
import { auditNote } from "@/lib/audit";
import { refreshAdmin } from "@/lib/revalidate";

export const setOrderStatus = adminAction(
  z.object({ id: z.number().int(), status: z.enum(["new", "in_progress", "completed", "cancelled"]) }),
  async ({ id, status }) => {
    const o = await db().query.orders.findFirst({ where: eq(s.orders.id, id) });
    await db().update(s.orders).set({ status }).where(eq(s.orders.id, id));
    if (o) auditNote({ target: `${o.ref} · ${o.name}`, changes: [{ field: "status", from: o.status, to: status }] });
    refreshAdmin();
  },
  { module: "orders", action: "status" },
);

export const deleteOrder = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  const [row] = await db().delete(s.orders).where(eq(s.orders.id, id)).returning({ ref: s.orders.ref, name: s.orders.name });
  if (row) auditNote({ target: `${row.ref} · ${row.name}` });
  refreshAdmin();
}, { module: "orders", action: "delete" });
