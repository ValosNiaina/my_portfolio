"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { adminAction } from "./action";
import { refreshAdmin } from "@/lib/revalidate";

export const setOrderStatus = adminAction(
  z.object({ id: z.number().int(), status: z.enum(["new", "in_progress", "completed", "cancelled"]) }),
  async ({ id, status }) => {
    await db().update(s.orders).set({ status }).where(eq(s.orders.id, id));
    refreshAdmin();
  },
);

export const deleteOrder = adminAction(z.object({ id: z.number().int() }), async ({ id }) => {
  await db().delete(s.orders).where(eq(s.orders.id, id));
  refreshAdmin();
});
