import Link from "next/link";
import { count, isNull } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, hasDb, schema as s } from "@/db";
import { PageHead } from "@/components/admin/ui";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { makeT } from "@/lib/admin/i18n";
import { listNotifications, NOTIFICATION_TYPES, type NotificationType } from "@/lib/notifications";
import { NotificationList } from "./NotificationList";

const TYPE_LABEL: Record<NotificationType, string> = { order: "Orders", message: "Messages", booking: "Call bookings", booking_cancelled: "Cancelled calls", reminders: "Follow-up reminders", client_comment: "Client comments", client_approved: "Client approvals", client_changes: "Changes requested", subscription: "Subscriptions", mail_failed: "Email problems", backup_failed: "Backups" };

export default async function NotificationsPage({ searchParams }: PageProps<"/admin/notifications">) {
  await requireAdminPage();
  const t = makeT(await getAdminLang());
  const sp = await searchParams;
  const unread = sp.show === "unread";
  const type = NOTIFICATION_TYPES.includes(sp.type as NotificationType) ? (sp.type as NotificationType) : null;
  const [items, unreadCount] = await Promise.all([
    listNotifications({ unread, type }),
    hasDb() ? db().select({ n: count() }).from(s.notifications).where(isNull(s.notifications.readAt)).then((r) => r[0].n) : 0,
  ]);
  const url = (p: { show?: string | null; type?: string | null }) => {
    const q = new URLSearchParams();
    const show = p.show !== undefined ? p.show : unread ? "unread" : null;
    const ty = p.type !== undefined ? p.type : type;
    if (show) q.set("show", show);
    if (ty) q.set("type", ty);
    return `/admin/notifications${q.size ? `?${q}` : ""}`;
  };
  const chip = (on: boolean) => `rounded-full border px-4 py-1.5 text-[14px] ${on ? "bg-[var(--soft)] text-[var(--soft-ink)] border-[var(--accent)]" : "border-[var(--line)] hover:border-[var(--accent)]"}`;
  return (
    <>
      <PageHead title="Notifications" sub="New orders, contact messages and emails that could not be sent."
        actions={<Link href="/admin/settings#notifications" className="text-[14px] font-medium text-[var(--accent-text)] hover:underline">{t("Email notification settings")}</Link>} />
      <div className="mb-6 flex flex-wrap items-center gap-2" data-testid="notif-filters">
        <Link href={url({ show: null })} className={chip(!unread)}>{t("All")}</Link>
        <Link href={url({ show: "unread" })} className={chip(unread)}>{t("Unread")} ({unreadCount})</Link>
        <span className="mx-1 hidden h-6 w-px bg-[var(--line)] sm:block" aria-hidden />
        <Link href={url({ type: null })} className={chip(!type)}>{t("All types")}</Link>
        {NOTIFICATION_TYPES.map((k) => <Link key={k} href={url({ type: k })} className={chip(type === k)}>{t(TYPE_LABEL[k])}</Link>)}
      </div>
      <NotificationList items={items} unreadCount={unreadCount} filtered={unread || !!type} />
    </>
  );
}
