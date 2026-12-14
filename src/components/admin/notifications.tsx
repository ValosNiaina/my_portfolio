"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { markNotifications } from "@/lib/admin/notification-actions";
import type { NotificationItem } from "@/lib/notifications";
import { formatMoney } from "@/lib/format";
import { useDateLocale, useLang, useT } from "@/components/admin/ui";
import { Icon, type IconName } from "@/components/admin/icons";

export type NotificationSummary = { unread: number; items: NotificationItem[] };

/** Title + detail line of a notification, in the dashboard language. */
export function useDescribe() {
  const t = useT();
  const lang = useLang();
  const loc = useDateLocale();
  return (n: NotificationItem): { title: string; body: string; icon: IconName; tone: "accent" | "info" | "danger" } => {
    const d = n.data;
    const who = String(d.name ?? "");
    if (n.type === "order") {
      const total = typeof d.total === "number" && d.currency ? formatMoney(d.total, String(d.currency), lang) : "";
      return { title: t("New order {ref}", { ref: String(d.ref ?? "") }), body: [who, total].filter(Boolean).join(" · "), icon: "inbox", tone: "accent" };
    }
    if (n.type === "message") return { title: t("New message from {name}", { name: who }), body: String(d.excerpt ?? ""), icon: "mail", tone: "info" };
    if (n.type === "booking") return { title: t("New call booked by {name}", { name: who }), body: d.at ? new Date(String(d.at)).toLocaleString(loc, { timeZone: "Indian/Antananarivo", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "", icon: "calendar", tone: "accent" };
    if (n.type === "booking_cancelled") return { title: t("Call cancelled by {name}", { name: who }), body: d.at ? new Date(String(d.at)).toLocaleString(loc, { timeZone: "Indian/Antananarivo", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "", icon: "calendar", tone: "danger" };
    if (n.type === "reminders") {
      const today = Number(d.today ?? 0), late = Number(d.overdue ?? 0);
      return { title: t("Follow-ups to do: {n}", { n: today + late }), body: [today ? t("{n} today", { n: today }) : "", late ? t("{n} overdue", { n: late }) : ""].filter(Boolean).join(" · "), icon: "check", tone: late ? "danger" : "accent" };
    }
    if (n.type === "client_comment") return { title: t("New comment from {name}", { name: who }), body: [String(d.project ?? ""), String(d.excerpt ?? "")].filter(Boolean).join(" · "), icon: "message", tone: "info" };
    if (n.type === "client_approved") return { title: t("{name} approved {item}", { name: who, item: String(d.deliverable ?? "") }), body: [String(d.project ?? ""), d.version ? t("version {n}", { n: Number(d.version) }) : ""].filter(Boolean).join(" · "), icon: "check", tone: "accent" };
    if (n.type === "client_changes") return { title: t("{name} asked for changes on {item}", { name: who, item: String(d.deliverable ?? "") }), body: [String(d.project ?? ""), String(d.excerpt ?? "")].filter(Boolean).join(" · "), icon: "message", tone: "danger" };
    if (n.type === "subscription") return { title: t("New subscription request from {name}", { name: who }), body: String(d.plan ?? ""), icon: "repeat", tone: "accent" };
    if (n.type === "backup_failed") return { title: t("Automatic backup failed"), body: String(d.error ?? ""), icon: "alert", tone: "danger" };
    return { title: t("Email not sent for {ref}", { ref: String(d.ref ?? "") }), body: t("Saved in the dashboard. Check the email settings (Resend)."), icon: "alert", tone: "danger" };
  };
}

export function useAgo() {
  const loc = useDateLocale();
  return (iso: string) => {
    const s = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
    const rtf = new Intl.RelativeTimeFormat(loc, { numeric: "auto" });
    const a = Math.abs(s);
    if (a < 60) return rtf.format(0, "second");
    if (a < 3600) return rtf.format(Math.round(s / 60), "minute");
    if (a < 86400) return rtf.format(Math.round(s / 3600), "hour");
    if (a < 86400 * 7) return rtf.format(Math.round(s / 86400), "day");
    return new Date(iso).toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric" });
  };
}

const TONE = {
  accent: "bg-[var(--soft)] text-[var(--accent-text)]",
  info: "bg-[color-mix(in_srgb,var(--info)_14%,transparent)] text-[var(--info-text)]",
  danger: "bg-[color-mix(in_srgb,var(--danger)_14%,transparent)] text-[var(--danger-text)]",
};

export function NotificationIcon({ icon, tone }: { icon: IconName; tone: keyof typeof TONE }) {
  return <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${TONE[tone]}`}><Icon name={icon} size={17} /></span>;
}

/** Bell in the top bar: unread count, latest items, mark all read. Refreshes every minute. */
export function NotificationBell({ initial, onUnread }: { initial: NotificationSummary; onUnread?: (n: number) => void }) {
  const t = useT();
  const describe = useDescribe();
  const ago = useAgo();
  const router = useRouter();
  const path = usePathname();
  const [data, setData] = useState(initial);
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(initial.unread);

  useEffect(() => { setData(initial); last.current = initial.unread; }, [initial]);
  useEffect(() => { onUnread?.(data.unread); }, [data.unread, onUnread]);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/notifications", { cache: "no-store" });
      if (!r.ok) return;
      const next = (await r.json()) as NotificationSummary;
      setData(next);
      // a new event arrived: refresh the page so counters (e.g. new orders) follow
      if (next.unread > last.current) router.refresh();
      last.current = next.unread;
    } catch { /* offline: keep what we have */ }
  }, [router]);

  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === "visible") load(); }, 60_000);
    const vis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", vis); };
  }, [load]);
  // opening an order marks its notifications read on the server: pick that up
  useEffect(() => { load(); }, [path, load]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  const markAll = () => start(async () => {
    setData((d) => ({ unread: 0, items: d.items.map((i) => ({ ...i, read: true })) }));
    last.current = 0;
    await markNotifications({ ids: "all", read: true });
    router.refresh();
  });
  const openOne = (n: NotificationItem) => {
    setOpen(false);
    if (!n.read) {
      setData((d) => ({ unread: Math.max(0, d.unread - 1), items: d.items.map((i) => (i.id === n.id ? { ...i, read: true } : i)) }));
      last.current = Math.max(0, last.current - 1);
      markNotifications({ ids: [n.id], read: true });
    }
  };

  const label = data.unread > 0 ? t("Notifications ({n} unread)", { n: data.unread }) : t("Notifications");
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="dialog" aria-label={label} title={label} data-testid="notif-bell"
        className="relative grid h-9 w-9 place-items-center rounded-lg border border-[var(--line)] bg-[var(--bg-2)] text-[var(--muted)] transition-colors hover:text-[var(--accent-text)] hover:border-[var(--accent)]">
        <Icon name="bell" size={17} />
        {data.unread > 0 && (
          <span data-testid="notif-count" className="absolute -right-1.5 -top-1.5 min-w-[18px] rounded-full bg-[var(--accent-strong)] px-1 text-center text-[11px] font-semibold leading-[18px] text-[var(--on-accent)] ring-2 ring-[var(--bg)]">
            {data.unread > 99 ? "99+" : data.unread}
          </span>
        )}
      </button>
      {open && (
        <div role="dialog" aria-label={t("Notifications")} data-testid="notif-panel"
          className="fixed inset-x-3 top-[68px] z-50 rounded-xl border border-[var(--line)] bg-[var(--bg-2)] shadow-[var(--shadow-lg)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-[380px]">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3">
            <p className="font-semibold">{t("Notifications")}</p>
            {data.unread > 0 && (
              <button type="button" onClick={markAll} data-testid="notif-mark-all" className="text-[13px] font-medium text-[var(--accent-text)] hover:underline">{t("Mark all as read")}</button>
            )}
          </div>
          {data.items.length === 0 ? (
            <p className="px-4 py-10 text-center text-[14px] text-[var(--muted)]">{t("No notifications yet. New orders and messages will appear here.")}</p>
          ) : (
            <ul className="max-h-[min(420px,60vh)] overflow-y-auto py-1">
              {data.items.map((n) => {
                const v = describe(n);
                return (
                  <li key={n.id}>
                    <Link href={n.href} onClick={() => openOne(n)} data-testid="notif-item" data-read={n.read}
                      className="flex gap-3 px-4 py-3 hover:bg-[var(--bg-3)]">
                      <NotificationIcon icon={v.icon} tone={v.tone} />
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-[14px] ${n.read ? "" : "font-semibold"}`}>{v.title}</span>
                        {v.body && <span className="block truncate text-[13px] text-[var(--muted)]">{v.body}</span>}
                        <span className="block text-[12px] text-[var(--muted)]">{ago(n.createdAt)}</span>
                      </span>
                      {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" aria-label={t("Unread notification")} />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/admin/notifications" onClick={() => setOpen(false)} className="block border-t border-[var(--line)] px-4 py-3 text-center text-[13px] font-medium text-[var(--accent-text)] hover:bg-[var(--bg-3)]">
            {t("See all notifications")}
          </Link>
        </div>
      )}
    </div>
  );
}
