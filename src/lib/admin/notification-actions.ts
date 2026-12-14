"use server";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { setNotificationsRead } from "@/lib/notifications";
import { refreshAdmin } from "@/lib/revalidate";
import { adminAction } from "./action";
import { auditNote, changesBetween } from "@/lib/audit";
import { eq } from "drizzle-orm";
import { defaultNotifications } from "@/content/defaults";

export const markNotifications = adminAction(z.object({
  ids: z.union([z.literal("all"), z.array(z.number().int().positive()).max(500)]),
  read: z.boolean(),
}), async ({ ids, read }) => {
  await setNotificationsRead(ids, read);
  refreshAdmin();
});

export const saveNotificationSettings = adminAction(z.object({
  email: z.object({ order: z.boolean(), message: z.boolean(), booking: z.boolean().optional(), client: z.boolean().optional(), subscription: z.boolean().optional() }),
}), async (value) => {
  const old = await db().query.settings.findFirst({ where: eq(s.settings.key, "notifications") });
  await db().insert(s.settings).values({ key: "notifications", value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: s.settings.key, set: { value, updatedAt: new Date() } });
  auditNote({ entityId: "notifications", target: "Notification emails", changes: changesBetween(((old?.value ?? defaultNotifications) as { email: Record<string, unknown> }).email, value.email) });
  refreshAdmin();
}, { module: "settings", action: "update" });
