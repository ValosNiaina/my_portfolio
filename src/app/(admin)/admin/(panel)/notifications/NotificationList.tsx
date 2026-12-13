"use client";
import Link from "next/link";
import { markNotifications } from "@/lib/admin/notification-actions";
import type { NotificationItem } from "@/lib/notifications";
import { Button, Empty, useAction, useDateLocale, useT } from "@/components/admin/ui";
import { NotificationIcon, useAgo, useDescribe } from "@/components/admin/notifications";

export function NotificationList({ items, unreadCount, filtered }: { items: NotificationItem[]; unreadCount: number; filtered: boolean }) {
  const t = useT();
  const loc = useDateLocale();
  const describe = useDescribe();
  const ago = useAgo();
  const { run, pending } = useAction();
  const mark = (ids: number[] | "all", read: boolean) => run(() => markNotifications({ ids, read }), "");

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-[var(--muted)]">{t("{n} unread", { n: unreadCount })}</p>
        {unreadCount > 0 && <Button variant="ghost" disabled={pending} onClick={() => mark("all", true)} data-testid="page-mark-all">Mark all as read</Button>}
      </div>
      {items.length === 0 ? (
        <Empty text={filtered ? "No notifications match this filter." : "No notifications yet. New orders and messages will appear here."} />
      ) : (
        <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] shadow-[var(--shadow)]" data-testid="notif-list">
          {items.map((n) => {
            const v = describe(n);
            const date = new Date(n.createdAt).toLocaleString(loc, { timeZone: "Indian/Antananarivo", dateStyle: "medium", timeStyle: "short" });
            return (
              <li key={n.id} data-testid="notif-row" data-read={n.read} className={`flex items-start gap-3 p-4 sm:items-center ${n.read ? "" : "bg-[color-mix(in_srgb,var(--soft)_45%,transparent)]"}`}>
                <NotificationIcon icon={v.icon} tone={v.tone} />
                <Link href={n.href} onClick={() => !n.read && markNotifications({ ids: [n.id], read: true })} className="min-w-0 flex-1">
                  <span className={`block text-[15px] ${n.read ? "" : "font-semibold"}`}>{v.title}</span>
                  {v.body && <span className="block break-words text-[14px] text-[var(--muted)] line-clamp-2">{v.body}</span>}
                  <span className="block text-[12.5px] text-[var(--muted)]" title={date}>{ago(n.createdAt)} · {date}</span>
                </Link>
                <button type="button" disabled={pending} onClick={() => mark([n.id], !n.read)} data-testid="notif-toggle"
                  className="shrink-0 rounded-lg px-2.5 py-1.5 text-[13px] text-[var(--muted)] hover:bg-[var(--bg-3)] hover:text-[var(--ink)]">
                  {n.read ? t("Mark as unread") : t("Mark as read")}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
