"use client";
import { useEffect, useRef, useState } from "react";
import { formatMinor, factor } from "@/lib/quote-core";
import { useDateLocale, useLang, useT } from "@/components/admin/ui";

/** Money received per month for one currency (one chart per currency: amounts are never mixed or converted). */
export function RevenueChart({ months, currency, year }: { months: number[]; currency: string; year: number }) {
  const t = useT();
  const lang = useLang();
  const loc = useDateLocale();
  const [hover, setHover] = useState<number | null>(null);
  // drawn at the real width, so text stays the same size on a phone and on a wide screen
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 220, P = { l: 52, r: 8, t: 12, b: 26 };
  const major = months.map((m) => m / factor(currency));
  const max = Math.max(...major, 0);
  const step = (() => {
    if (max <= 0) return 1;
    const raw = max / 3, p = 10 ** Math.floor(Math.log10(raw)), n = raw / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  })();
  const top = step * 3;
  const cw = (W - P.l - P.r) / 12, bw = Math.min(28, cw - 8);
  const y = (v: number) => P.t + (H - P.t - P.b) * (1 - v / top);
  const base = y(0);
  const compact = new Intl.NumberFormat(lang === "fr" ? "fr-FR" : "en-US", { notation: "compact", maximumFractionDigits: 1 });
  const month = (i: number, style: "narrow" | "short" | "long") => new Date(Date.UTC(year, i, 15)).toLocaleDateString(loc, { month: style, timeZone: "UTC" });
  const bar = (x: number, v: number) => {
    const h = Math.max(0, base - y(v));
    if (h < 0.5) return "";
    const r = Math.min(4, h, bw / 2);
    return `M${x},${base}V${base - h + r}Q${x},${base - h} ${x + r},${base - h}H${x + bw - r}Q${x + bw},${base - h} ${x + bw},${base - h + r}V${base}Z`;
  };
  return (
    <div ref={box} className="relative" data-testid={`revenue-chart-${currency}`}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block" role="img"
        aria-label={t("Received per month in {year}", { year }) + ` (${currency})`} onMouseLeave={() => setHover(null)}>
        {[0, 1, 2, 3].map((k) => (
          <g key={k}>
            <line x1={P.l} x2={W - P.r} y1={y(step * k)} y2={y(step * k)} stroke="var(--line)" strokeDasharray={k ? "3 4" : undefined} />
            <text x={P.l - 8} y={y(step * k) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{max > 0 ? compact.format(step * k) : k === 0 ? "0" : ""}</text>
          </g>
        ))}
        {major.map((v, i) => {
          const x = P.l + i * cw + (cw - bw) / 2;
          return (
            <g key={i}>
              <path d={bar(x, v)} fill="var(--chart-1)" opacity={hover == null || hover === i ? 1 : 0.45} />
              <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">{cw < 34 ? month(i, "narrow") : month(i, "short").replace(".", "").slice(0, 4)}</text>
              <rect x={P.l + i * cw} y={P.t} width={cw} height={H - P.t - P.b} fill="transparent" data-month={i + 1}
                onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}
                aria-label={`${month(i, "long")} : ${formatMinor(months[i], currency, lang)}`} />
            </g>
          );
        })}
      </svg>
      {hover != null && (
        <div className="pointer-events-none absolute top-2 rounded-lg border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2 text-[13px] shadow-[var(--shadow-lg)] whitespace-nowrap" data-testid="revenue-tooltip"
          style={{ left: `${((P.l + (hover + 0.5) * cw) / W) * 100}%`, transform: `translateX(${hover > 5 ? "-105%" : "5%"})` }}>
          <p className="font-medium mb-1 capitalize">{month(hover, "long")} {year}</p>
          <p className="flex gap-4 justify-between"><span className="text-[var(--muted)]">{t("Paid")}</span><b className="tabular-nums">{formatMinor(months[hover], currency, lang)}</b></p>
        </div>
      )}
    </div>
  );
}
