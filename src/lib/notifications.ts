import "server-only";
import { and, count, desc, eq, inArray, isNotNull, isNull, lt } from "drizzle-orm";
import { db, hasDb, schema as s } from "@/db";

export type NotificationType = "order" | "message" | "booking" | "booking_cancelled" | "reminders" | "client_comment" | "client_approved" | "client_changes" | "subscription" | "mail_failed" | "backup_failed";
export const NOTIFICATION_TYPES: NotificationType[] = ["order", "message", "booking", "booking_cancelled", "reminders", "client_comment", "client_approved", "client_changes", "subscription", "mail_failed", "backup_failed"];

export type NotificationItem = {
  id: number;
  type: NotificationType;
  data: Record<string, string | number | null>;
  href: string;
  read: boolean;
  createdAt: string;
};

/** Read notifications older than this are removed automatically. */
const KEEP_READ_DAYS = 90;

/**
 * Record a real event for the dashboard. Never throws: a notification must
 * never make an order or a message fail.
 */
export async function notify(n: { type: NotificationType; data: Record<string, string | number | null>; href?: string; orderId?: number | null }) {
  if (!hasDb()) return;
  try {
    const href = n.href && n.href.startsWith("/admin") ? n.href : "/admin/notifications";
    await db().insert(s.notifications).values({ type: n.type, data: n.data, href, orderId: n.orderId ?? null });
    await db().delete(s.notifications).where(and(
      isNotNull(s.notifications.readAt),
      lt(s.notifications.createdAt, new Date(Date.now() - KEEP_READ_DAYS * 86400_000)),
    ));
  } catch (e) {
    console.error("[notifications] could not save", e);
  }
}

const toItem = (r: typeof s.notifications.$inferSelect): NotificationItem => ({
  id: r.id, type: r.type as NotificationType, data: r.data, href: r.href, read: r.readAt != null, createdAt: r.createdAt.toISOString(),
});

/** Unread count + latest items, for the bell in the top bar. */
export async function notificationSummary(limit = 8) {
  if (!hasDb()) return { unread: 0, items: [] as NotificationItem[] };
  const d = db();
  const [[{ n }], rows] = await Promise.all([
    d.select({ n: count() }).from(s.notifications).where(isNull(s.notifications.readAt)),
    d.select().from(s.notifications).orderBy(desc(s.notifications.createdAt), desc(s.notifications.id)).limit(limit),
  ]);
  return { unread: n, items: rows.map(toItem) };
}

/** Full list for the Notifications page. */
export async function listNotifications(f: { unread?: boolean; type?: NotificationType | null; limit?: number }) {
  if (!hasDb()) return [] as NotificationItem[];
  const where = and(
    f.unread ? isNull(s.notifications.readAt) : undefined,
    f.type ? eq(s.notifications.type, f.type) : undefined,
  );
  const rows = await db().select().from(s.notifications).where(where)
    .orderBy(desc(s.notifications.createdAt), desc(s.notifications.id)).limit(f.limit ?? 200);
  return rows.map(toItem);
}

/** Opening an order marks its notifications as read. Returns true when something changed. */
export async function markOrderNotificationsRead(orderId: number) {
  if (!hasDb()) return false;
  const rows = await db().update(s.notifications).set({ readAt: new Date() })
    .where(and(eq(s.notifications.orderId, orderId), isNull(s.notifications.readAt))).returning({ id: s.notifications.id });
  return rows.length > 0;
}

export async function setNotificationsRead(ids: number[] | "all", read: boolean) {
  const value = read ? new Date() : null;
  const d = db();
  if (ids === "all") {
    await d.update(s.notifications).set({ readAt: value }).where(read ? isNull(s.notifications.readAt) : undefined);
    return;
  }
  if (ids.length) await d.update(s.notifications).set({ readAt: value }).where(inArray(s.notifications.id, ids));
}
