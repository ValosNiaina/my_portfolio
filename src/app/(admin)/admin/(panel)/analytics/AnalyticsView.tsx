"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Bucket, Report, Totals } from "@/lib/analytics/report";
import { Button, Card, useDateLocale, useLang, useT } from "@/components/admin/ui";

type Preset = "today" | "7d" | "30d" | "90d" | "custom";
const PRESETS: { id: Preset; label: string }[] = [
  { id: "today", label: "Today" }, { id: "7d", label: "Last 7 days" }, { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 90 days" }, { id: "custom", label: "Custom" },
];
// chart colours, validated for colour-blind separation on the dark surface
const C_VIEWS = "var(--chart-1)";
const C_VISITORS = "var(--chart-2)";

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parseYmd = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };

function rangeFor(p: Preset, custom: { from: string; to: string }) {
  const today = startOfDay(new Date());
  if (p === "today") return { from: today, to: addDays(today, 1) };
  if (p === "custom") return { from: parseYmd(custom.from), to: addDays(parseYmd(custom.to), 1) };
  const days = p === "7d" ? 7 : p === "30d" ? 30 : 90;
  return { from: addDays(today, -(days - 1)), to: addDays(today, 1) };
}

const fmt = new Intl.NumberFormat("fr-FR");
const duration = (ms: number) => {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${Math.floor(m / 60)}h ${m % 60}m`;
};

export function AnalyticsView() {
  const [preset, setPreset] = useState<Preset>("7d");
  const [custom, setCustom] = useState(() => { const t = startOfDay(new Date()); return { from: ymd(addDays(t, -13)), to: ymd(t) }; });
  const [bucket, setBucket] = useState<Exclude<Bucket, "hour">>("day");
  const [data, setData] = useState<Report | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [error, setError] = useState("");
  const [realtime, setRealtime] = useState<number | null>(null);
  const reqId = useRef(0);
  const router = useRouter();
  const t = useT();
  const ln = useLang();

  const customValid = preset !== "custom" || (custom.from && custom.to && custom.from <= custom.to);
  const effBucket: Bucket = preset === "today" ? "hour" : bucket;

  const load = useCallback(async () => {
    if (!customValid) return;
    const id = ++reqId.current;
    setState("loading");
    const { from, to } = rangeFor(preset, custom);
    const q = new URLSearchParams({ from: from.toISOString(), to: to.toISOString(), tz: tz(), bucket: effBucket });
    try {
      const r = await fetch(`/api/admin/analytics?${q}`, { cache: "no-store" });
      if (r.status === 401) { router.push("/admin/login"); return; }
      const j = await r.json();
      if (id !== reqId.current) return;
      if (!r.ok) throw new Error(j.error || "Could not load analytics.");
      setData(j); setRealtime(j.realtime); setState("ok");
    } catch (e) {
      if (id !== reqId.current) return;
      setError(e instanceof Error ? e.message : "Could not load analytics."); setState("error");
    }
  }, [preset, custom, effBucket, customValid, router]);

  useEffect(() => { load(); }, [load]);

  // refresh the live counter every 30 s (cheap: one tiny query)
  useEffect(() => {
    const t = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const now = new Date();
      const q = new URLSearchParams({ from: new Date(+now - 60_000).toISOString(), to: now.toISOString(), tz: tz(), bucket: "hour" });
      try { const r = await fetch(`/api/admin/analytics?${q}`, { cache: "no-store" }); if (r.ok) setRealtime((await r.json()).realtime); } catch {}
    }, 30_000);
    return () => clearInterval(t);
  }, []);

  const loading = state === "loading";
  return (
    <div className="grid gap-6">
      {/* filters: one row above everything */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("Date range")}>
        {PRESETS.map((p) => (
          <button key={p.id} type="button" onClick={() => setPreset(p.id)} aria-pressed={preset === p.id}
            className={`h-9 rounded-lg px-3 text-[14px] transition-colors ${preset === p.id ? "bg-[var(--soft)] text-[var(--soft-ink)] ring-1 ring-inset ring-[var(--accent)] font-medium" : "border border-[var(--line)] hover:border-[var(--accent)]"}`}>
            {t(p.label)}
          </button>
        ))}
        {preset === "custom" && (
          <div className="flex flex-wrap items-center gap-2 text-[14px]">
            <label className="flex items-center gap-2"><span className="text-[var(--muted)]">{t("From")}</span>
              <input type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className="h-9 rounded-lg border border-[var(--line)] bg-transparent px-2 [color-scheme:dark]" /></label>
            <label className="flex items-center gap-2"><span className="text-[var(--muted)]">{t("To")}</span>
              <input type="date" value={custom.to} min={custom.from} max={ymd(new Date())} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className="h-9 rounded-lg border border-[var(--line)] bg-transparent px-2 [color-scheme:dark]" /></label>
            {!customValid && <span className="text-[var(--danger-text)] text-[13px]">{t("Choose a start date before the end date.")}</span>}
          </div>
        )}
        <Button variant="ghost" className="ml-auto !h-9" onClick={load} disabled={loading}>{loading ? t("Loading…") : t("Refresh")}</Button>
      </div>

      {state === "error" ? (
        <Card>
          <div className="py-10 text-center">
            <p className="font-medium mb-1">{t("Analytics could not be loaded.")}</p>
            <p className="text-[var(--muted)] text-[14px] mb-5">{t(error)}</p>
            <Button onClick={load}>{t("Try again")}</Button>
          </div>
        </Card>
      ) : (
        <>
          <Cards data={data} loading={loading} realtime={realtime} />
          <Card title="Traffic" actions={preset === "today" ? <span className="text-[13px] text-[var(--muted)]">{t("By hour")}</span> : (
            <div className="flex gap-1" role="group" aria-label={t("Group by")}>
              {(["day", "week", "month"] as const).map((b) => (
                <button key={b} type="button" onClick={() => setBucket(b)} aria-pressed={bucket === b}
                  className={`h-8 rounded-md px-3 text-[13px] ${bucket === b ? "bg-[var(--soft)] text-[var(--soft-ink)] ring-1 ring-inset ring-[var(--accent)] font-medium" : "border border-[var(--line)] hover:border-[var(--accent)]"}`}>
                  {b === "day" ? t("Daily") : b === "week" ? t("Weekly") : t("Monthly")}
                </button>
              ))}
            </div>
          )}>
            {loading && !data ? <Skeleton h={280} /> : data && data.totals.views === 0 ? <EmptyState first={data.firstSeen} /> : data ? <TrafficChart data={data} dim={loading} /> : null}
          </Card>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Most visited pages"><BarList loading={loading && !data} rows={data?.pages.map((p) => ({ label: p.key, value: p.views, sub: t("{n} visitors", { n: fmt.format(p.visitors) }) }))} unit="views" /></Card>
            <Card title="Traffic sources">
              <BarList loading={loading && !data} rows={data?.sources.map((s) => ({ label: t(SOURCE_LABEL[s.key] ?? s.key), value: s.visits }))} unit="entries" />
              {data && data.referrers.length > 0 && (
                <div className="mt-6">
                  <p className="text-[13px] text-[var(--muted)] mb-3">{t("Top referring sites")}</p>
                  <BarList rows={data.referrers.map((r) => ({ label: r.key, value: r.visits, sub: t(SOURCE_LABEL[r.source] ?? r.source) }))} unit="entries" />
                </div>
              )}
            </Card>
            <Card title="Countries"><BarList loading={loading && !data} rows={data?.countries.map((c) => ({ label: countryName(c.key, ln, t), value: c.visitors }))} unit="visitors" /></Card>
            <div className="grid gap-6">
              <Card title="Devices"><BarList loading={loading && !data} rows={data?.devices.map((d) => ({ label: cap(t(d.key)), value: d.visitors }))} unit="visitors" /></Card>
              <Card title="Browsers"><BarList loading={loading && !data} rows={data?.browsers.map((b) => ({ label: b.key, value: b.visitors }))} unit="visitors" /></Card>
            </div>
          </div>
          <Definitions />
        </>
      )}
    </div>
  );
}

const SOURCE_LABEL: Record<string, string> = { search: "Search engines", social: "Social media", referral: "Other websites", direct: "Direct / unknown" };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function countryName(code: string, ln: string, t: (s: string) => string) {
  if (code === "??") return t("Unknown");
  try { return `${String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0)))}  ${new Intl.DisplayNames([ln], { type: "region" }).of(code) ?? code}`; } catch { return code; }
}

function Delta({ cur, prev }: { cur: number; prev: number }) {
  const t = useT();
  if (prev === 0 && cur === 0) return <span className="text-[var(--muted)]">{t("no change")}</span>;
  if (prev === 0) return <span className="text-[var(--muted)]">{t("no data in previous period")}</span>;
  const pct = ((cur - prev) / prev) * 100;
  const up = pct >= 0;
  return (
    <span className={up ? "text-[var(--accent-text)]" : "text-[var(--danger-text)]"}>
      <span aria-hidden>{up ? "↑" : "↓"}</span> {Math.abs(pct).toFixed(pct !== 0 && Math.abs(pct) < 10 ? 1 : 0)}%
      <span className="text-[var(--muted)]"> {t("vs previous period")}</span>
    </span>
  );
}

function Cards({ data, loading, realtime }: { data: Report | null; loading: boolean; realtime: number | null }) {
  const tr = useT();
  const t = data?.totals, p = data?.previous;
  const items: { label: string; hint: string; value: (x: Totals) => string; raw: (x: Totals) => number }[] = [
    { label: "Total views", hint: "Every page displayed, including navigation between pages.", value: (x) => fmt.format(x.views), raw: (x) => x.views },
    { label: "Unique visitors", hint: "Distinct visitors per day (counted without cookies, so the same person on two days counts twice).", value: (x) => fmt.format(x.visitors), raw: (x) => x.visitors },
    { label: "Sessions", hint: "Visits: a session ends after 30 minutes without activity.", value: (x) => fmt.format(x.sessions), raw: (x) => x.sessions },
    { label: "Avg. engagement", hint: "Time the page was visible and open, per session.", value: (x) => duration(x.avgEngagedMs), raw: (x) => x.avgEngagedMs },
  ];
  return (
    <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
      {items.map((it) => (
        <div key={it.label} className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-5" title={tr(it.hint)}>
          <p className="text-[13px] text-[var(--muted)]">{tr(it.label)}</p>
          {t ? <p className={`text-[30px] md:text-[34px] font-semibold tracking-tight tabular-nums transition-opacity ${loading ? "opacity-50" : ""}`}>{it.value(t)}</p> : <Skeleton h={40} className="my-1" />}
          <p className="text-[12px] min-h-[18px]">{t && p ? <Delta cur={it.raw(t)} prev={it.raw(p)} /> : null}</p>
        </div>
      ))}
      <div className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-5 col-span-2 lg:col-span-1" title={tr("Visitors with the site open in the last 5 minutes.")}>
        <p className="text-[13px] text-[var(--muted)] flex items-center gap-2">
          <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full rounded-full bg-[var(--accent)] opacity-60 animate-ping" /><span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--accent)]" /></span>
          {tr("Online now")}
        </p>
        {realtime == null ? <Skeleton h={40} className="my-1" /> : <p className="text-[30px] md:text-[34px] font-semibold tracking-tight tabular-nums">{fmt.format(realtime)}</p>}
        <p className="text-[12px] text-[var(--muted)]">{tr("active in the last 5 minutes")}</p>
      </div>
    </div>
  );
}

function Skeleton({ h, className = "" }: { h: number; className?: string }) {
  return <div className={`rounded-lg bg-[var(--line)] animate-pulse ${className}`} style={{ height: h }} aria-hidden />;
}

function EmptyState({ first }: { first: string | null }) {
  const t = useT();
  return (
    <div className="py-14 text-center text-[var(--muted)]">
      <p className="text-[var(--ink)] font-medium mb-1">{t("No visits recorded in this period.")}</p>
      <p className="text-[14px]">{first ? t("Try a longer range.") : t("Tracking is on: the first visit to the public site will appear here within seconds. Open the site in a private window to test (your own signed-in visits are not counted).")}</p>
    </div>
  );
}

function BarList({ rows, unit, loading }: { rows?: { label: string; value: number; sub?: string }[]; unit: string; loading?: boolean }) {
  const t = useT();
  if (loading) return <div className="grid gap-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={34} />)}</div>;
  if (!rows || rows.length === 0) return <p className="text-[14px] text-[var(--muted)] py-4">{t("No data for this period.")}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="grid gap-1.5">
      {rows.map((r) => (
        <li key={r.label} className="relative flex items-center justify-between gap-4 rounded-md px-3 py-2 text-[14px]">
          <span className="absolute inset-y-0 left-0 rounded-md bg-[var(--line)]" style={{ width: `${(r.value / max) * 100}%` }} aria-hidden />
          <span className="relative truncate">{r.label}{r.sub && <span className="text-[var(--muted)] text-[12px] ml-2">{r.sub}</span>}</span>
          <span className="relative tabular-nums shrink-0">{fmt.format(r.value)} <span className="sr-only">{t(unit)}</span></span>
        </li>
      ))}
    </ul>
  );
}

/* ── chart: views and visitors over time, one axis, crosshair + tooltip ── */
function TrafficChart({ data, dim }: { data: Report; dim: boolean }) {
  const t = useT();
  const loc = useDateLocale();
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const s = data.series;
  const H = 260, P = { l: 40, r: 12, t: 12, b: 28 };
  const iw = Math.max(10, w - P.l - P.r), ih = H - P.t - P.b;
  const maxV = Math.max(1, ...s.map((d) => d.views));
  const nice = niceMax(maxV);
  const x = (i: number) => P.l + (s.length <= 1 ? iw / 2 : (i / (s.length - 1)) * iw);
  const y = (v: number) => P.t + ih - (v / nice) * ih;
  const line = (k: "views" | "visitors") => s.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join("");
  const ticks = [0, nice / 2, nice];
  const label = useMemo(() => labeler(data.range.bucket, loc, t), [data.range.bucket, loc, t]);
  const every = Math.max(1, Math.ceil(s.length / Math.max(2, Math.floor(iw / 70))));

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const i = s.length <= 1 ? 0 : Math.round(((px - P.l) / iw) * (s.length - 1));
    setHover(Math.max(0, Math.min(s.length - 1, i)));
  };
  const h = hover != null ? s[hover] : null;

  return (
    <div className={`transition-opacity ${dim ? "opacity-50" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3 text-[13px]">
        <div className="flex gap-4">
          <span className="flex items-center gap-2"><span className="h-[2px] w-4 rounded" style={{ background: C_VIEWS }} />{t("Views")}</span>
          <span className="flex items-center gap-2"><span className="h-[2px] w-4 rounded" style={{ background: C_VISITORS }} />{t("Unique visitors")}</span>
        </div>
        <button type="button" className="text-[var(--muted)] underline" onClick={() => setTable((v) => !v)}>{table ? t("Show chart") : t("Show as table")}</button>
      </div>
      {table ? (
        <div className="max-h-[320px] overflow-auto">
          <table className="w-full text-[14px] tabular-nums">
            <thead className="text-[var(--muted)] text-left"><tr><th className="py-1 font-normal">{t("Period")}</th><th className="font-normal text-right">{t("Views")}</th><th className="font-normal text-right">{t("Visitors")}</th></tr></thead>
            <tbody>{s.map((d) => <tr key={d.t} className="border-t border-[var(--line)]"><td className="py-1.5">{label(d.t, true)}</td><td className="text-right">{fmt.format(d.views)}</td><td className="text-right">{fmt.format(d.visitors)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div ref={box} className="relative">
          <svg width={w} height={H} role="img" aria-label={t("Views and unique visitors, {n} points", { n: s.length })} onPointerMove={onMove} onPointerLeave={() => setHover(null)} className="block touch-pan-y">
            {ticks.map((v) => (
              <g key={v}>
                <line x1={P.l} x2={P.l + iw} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeDasharray={v === 0 ? undefined : "2 4"} />
                <text x={P.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{fmt.format(v)}</text>
              </g>
            ))}
            {s.map((d, i) => i % every === 0 && (
              <text key={d.t} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">{label(d.t)}</text>
            ))}
            <path d={`${line("views")}L${x(s.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={C_VIEWS} opacity={0.08} />
            <path d={line("visitors")} fill="none" stroke={C_VISITORS} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <path d={line("views")} fill="none" stroke={C_VIEWS} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {s.length === 1 && <><circle cx={x(0)} cy={y(s[0].views)} r={4} fill={C_VIEWS} /><circle cx={x(0)} cy={y(s[0].visitors)} r={4} fill={C_VISITORS} /></>}
            {h && hover != null && (
              <g>
                <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={P.t + ih} stroke="var(--muted)" strokeWidth={1} />
                <circle cx={x(hover)} cy={y(h.views)} r={4.5} fill={C_VIEWS} stroke="var(--bg-2)" strokeWidth={2} />
                <circle cx={x(hover)} cy={y(h.visitors)} r={4.5} fill={C_VISITORS} stroke="var(--bg-2)" strokeWidth={2} />
              </g>
            )}
          </svg>
          {h && hover != null && (
            <div className="pointer-events-none absolute top-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[13px] shadow-lg"
              style={{ left: Math.min(Math.max(x(hover) + 12, 0), w - 170) }}>
              <p className="text-[var(--muted)] mb-1">{label(h.t, true)}</p>
              <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: C_VIEWS }} />{t("Views")} <b className="ml-auto pl-4 tabular-nums">{fmt.format(h.views)}</b></p>
              <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: C_VISITORS }} />{t("Visitors")} <b className="ml-auto pl-4 tabular-nums">{fmt.format(h.visitors)}</b></p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function niceMax(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

function labeler(bucket: Bucket, loc: string, t: (s: string) => string) {
  return (iso: string, long = false) => {
    const d = new Date(iso); // local wall-clock time already in the chosen zone
    if (bucket === "hour") return d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" }) + (long ? `, ${d.toLocaleDateString(loc, { day: "numeric", month: "short" })}` : "");
    if (bucket === "month") return d.toLocaleDateString(loc, { month: long ? "long" : "short", year: "numeric" });
    if (bucket === "week") return (long ? t("Week of") + " " : "") + d.toLocaleDateString(loc, { day: "numeric", month: "short" });
    return d.toLocaleDateString(loc, long ? { weekday: "short", day: "numeric", month: "short", year: "numeric" } : { day: "numeric", month: "short" });
  };
}

function Definitions() {
  const t = useT();
  const li = (k: string, v: string) => <li><b className="text-[var(--ink)]">{t(k)}</b>: {t(v)}</li>;
  return (
    <details className="rounded-xl border border-[var(--line)] p-5 text-[14px] text-[var(--muted)]">
      <summary className="cursor-pointer text-[var(--ink)]">{t("How these numbers are measured")}</summary>
      <ul className="mt-3 grid gap-2 list-disc pl-5">
        {li("Views", "each page shown, including moves between pages inside the site.")}
        {li("Unique visitors", "counted per day without cookies (an anonymous daily fingerprint is never stored as an IP). Someone returning on another day counts again, so multi-day totals are the sum of daily uniques.")}
        {li("Sessions", "a visit; it ends after 30 minutes without a new page view.")}
        {li("Engagement", "time the page was open and visible, averaged per session.")}
        {li("Online now", "visitors with a page open in the last 5 minutes.")}
        <li>{t("Not counted: bots and crawlers, preview/development deployments, visitors who ask not to be tracked (Do Not Track / Global Privacy Control), and your own visits while signed in to this dashboard. Ad-blockers rarely block it, as it is part of the site itself.")}</li>
      </ul>
    </details>
  );
}
