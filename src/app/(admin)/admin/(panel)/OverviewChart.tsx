"use client";
import { useState } from "react";
import { useDateLocale, useT } from "@/components/admin/ui";

/** Daily unique visitors and page views (real analytics rows), with a hover crosshair. */
export function OverviewChart({ series }: { series: { t: string; views: number; visitors: number }[] }) {
  const t = useT();
  const loc = useDateLocale();
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 200, P = { l: 34, r: 8, t: 10, b: 24 };
  const max = Math.max(1, ...series.map((s) => s.views));
  const nice = max <= 5 ? 5 : Math.ceil(max / 5) * 5;
  const x = (i: number) => P.l + (series.length < 2 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (series.length - 1));
  const y = (v: number) => P.t + (H - P.t - P.b) * (1 - v / nice);
  const line = (k: "views" | "visitors") => series.map((s, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(s[k]).toFixed(1)}`).join("");
  const day = (s: string) => new Date(s + "Z").toLocaleDateString(loc, { day: "numeric", month: "short", timeZone: "UTC" });
  const h = hover != null ? series[hover] : null;
  return (
    <div className="relative" data-testid="overview-chart">
      <div className="mb-3 flex flex-wrap gap-4 text-[13px] text-[var(--muted)]">
        <span className="flex items-center gap-2"><span className="h-[3px] w-4 rounded bg-[var(--chart-1)]" />{t("Unique visitors")}</span>
        <span className="flex items-center gap-2"><span className="h-[3px] w-4 rounded bg-[var(--chart-2)]" />{t("Views")}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={t("Visitors over the last 30 days")}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((px - P.l) / (W - P.l - P.r)) * (series.length - 1));
          setHover(Math.max(0, Math.min(series.length - 1, i)));
        }}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={P.l} x2={W - P.r} y1={y(nice * f)} y2={y(nice * f)} stroke="var(--line)" strokeDasharray={f ? "3 4" : undefined} />
            <text x={P.l - 8} y={y(nice * f) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{Math.round(nice * f)}</text>
          </g>
        ))}
        {series.length > 0 && [0, Math.floor((series.length - 1) / 2), series.length - 1].map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === series.length - 1 ? "end" : "middle"} fontSize="11" fill="var(--muted)">{day(series[i].t)}</text>
        ))}
        <path d={`${line("visitors")}L${x(series.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill="var(--chart-1)" opacity={0.1} />
        <path d={line("views")} fill="none" stroke="var(--chart-2)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <path d={line("visitors")} fill="none" stroke="var(--chart-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {h && hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} stroke="var(--muted)" strokeDasharray="2 3" />
            <circle cx={x(hover)} cy={y(h.views)} r={4.5} fill="var(--chart-2)" stroke="var(--bg-2)" strokeWidth={2} />
            <circle cx={x(hover)} cy={y(h.visitors)} r={4.5} fill="var(--chart-1)" stroke="var(--bg-2)" strokeWidth={2} />
          </g>
        )}
      </svg>
      {h && hover != null && (
        <div className="pointer-events-none absolute top-8 rounded-lg border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2 text-[13px] shadow-[var(--shadow-lg)]"
          style={{ left: `${(x(hover) / W) * 100}%`, transform: `translateX(${x(hover) > W / 2 ? "-105%" : "5%"})` }}>
          <p className="font-medium mb-1">{day(h.t)}</p>
          <p className="flex gap-4 justify-between"><span className="text-[var(--muted)]">{t("Unique visitors")}</span><b className="tabular-nums">{h.visitors}</b></p>
          <p className="flex gap-4 justify-between"><span className="text-[var(--muted)]">{t("Views")}</span><b className="tabular-nums">{h.views}</b></p>
        </div>
      )}
    </div>
  );
}
