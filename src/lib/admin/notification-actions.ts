"use server";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { setNotificationsRead } from "@/lib/notifications";
import { refreshAdmin } from "@/lib/revalidate";
import { adminAction } from "./action";

export const markNotifications = adminAction(z.object({
  ids: z.union([z.literal("all"), z.array(z.number().int().positive()).max(500)]),
  read: z.boolean(),
}), async ({ ids, read }) => {
  await setNotificationsRead(ids, read);
  refreshAdmin();
});

export const saveNotificationSettings = adminAction(z.object({
  email: z.object({ order: z.boolean(), message: z.boolean() }),
}), async (value) => {
  await db().insert(s.settings).values({ key: "notifications", value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: s.settings.key, set: { value, updatedAt: new Date() } });
  refreshAdmin();
});
