"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Session, ActivityEvent } from "@/lib/analytics/activity";
import { Badge, Card, useDateLocale, useLang, useT } from "@/components/admin/ui";
import { duration, lang, pagePath, place, sourceText } from "@/components/admin/visit";

const TZ = "Indian/Antananarivo";
const cap = (x: string | null) => (x ? x[0].toUpperCase() + x.slice(1) : "");

type Data = { now: string; list: Session[]; events: ActivityEvent[]; leads: { id: number; name: string; visitorId: string }[] };
const REFRESH = 15_000;

export function LiveView() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState<Date | null>(null);
  const router = useRouter();
  const t = useT();
  const ln = useLang();
  const loc = useDateLocale();
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/live", { cache: "no-store" });
      if (r.status === 401) { router.push("/admin/login"); return; }
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setData(j); setError(""); setUpdated(new Date());
    } catch (e) { setError(e instanceof Error && e.message ? e.message : t("Real-time data is unavailable right now.")); }
  }, [router, t]);
  useEffect(() => {
    load();
    const t = window.setInterval(() => { if (document.visibilityState === "visible") load(); }, REFRESH);
    return () => clearInterval(t);
  }, [load]);

  const now = data ? new Date(data.now).getTime() : 0;
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-5 min-w-[220px]">
          <p className="text-[13px] text-[var(--muted)] flex items-center gap-2">
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full rounded-full bg-[var(--accent)] opacity-60 animate-ping" /><span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--accent)]" /></span>
            {t("Active visitors")}
          </p>
          <p className="text-[40px] font-semibold tracking-tight tabular-nums">{data ? data.list.length : "–"}</p>
          <p className="text-[12px] text-[var(--muted)]">{t("page open in the last 5 minutes")}</p>
        </div>
        <p className="text-[12px] text-[var(--muted)]" aria-live="polite">
          {error ? <span className="text-[var(--danger-text)]">{t(error)}</span> : updated ? t("Updated {time} · refreshes every 15 s", { time: updated.toLocaleTimeString(loc, { timeZone: TZ }) }) : t("Loading…")}
        </p>
      </div>

      {data && data.list.length === 0 && (
        <Card><p className="py-10 text-center text-[var(--muted)]">{t("Nobody is on the site right now. New visitors appear here within seconds.")}</p></Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {data?.list.map((v) => {
          const idle = now - new Date(v.lastSeen).getTime() > 75_000;
          const ev = v.vid ? data.events.filter((e) => e.vid === v.vid && new Date(e.ts) >= new Date(v.start)) : [];
          const lead = v.vid ? data.leads.find((l) => l.visitorId === v.vid) : null;
          const current = v.pages[v.pages.length - 1];
          return (
            <Card key={v.key}>
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <p className="font-medium">{place(v.country, v.city, ln)}</p>
                  <p className="text-[13px] text-[var(--muted)]">{cap(t(v.device ?? ""))} · {v.browser} · {v.os}</p>
                </div>
                <Badge tone={idle ? "muted" : "ok"}>{idle ? t("Idle") : t("Active")}</Badge>
              </div>
              <dl className="grid grid-cols-[110px_1fr] gap-y-2 text-[14px]">
                <dt className="text-[var(--muted)]">{t("Viewing")}</dt><dd className="truncate"><span className="text-[var(--muted)] text-[12px] mr-1">{lang(current)}</span>{pagePath(current)}</dd>
                <dt className="text-[var(--muted)]">{t("Source")}</dt><dd>{sourceText(v.source, v.referrer, ln)}</dd>
                <dt className="text-[var(--muted)]">{t("Visit started")}</dt><dd>{new Date(v.start).toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit", timeZone: TZ })} · {t("{d} ago", { d: duration(now - new Date(v.start).getTime()) })}</dd>
                <dt className="text-[var(--muted)]">{t("Pages")}</dt><dd>{t("{n} viewed", { n: v.views })}</dd>
                {ev.length > 0 && <><dt className="text-[var(--muted)]">{t("Clicked")}</dt><dd>{[...new Set(ev.map((e) => e.label.split(":")[0]))].join(", ")}</dd></>}
                {lead && <><dt className="text-[var(--muted)]">{t("Lead")}</dt><dd><Link className="underline" href={`/admin/orders/${lead.id}`}>{lead.name}</Link></dd></>}
              </dl>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
