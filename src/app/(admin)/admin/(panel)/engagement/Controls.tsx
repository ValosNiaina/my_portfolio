"use client";
import { useEffect, useRef, useState } from "react";
import { removeNetwork, removeReaction } from "@/lib/admin/reaction-actions";
import { Button, useAction, useConfirm, useDateLocale, useT } from "@/components/admin/ui";

export function RemoveReaction({ id }: { id: number }) {
  const { run, pending } = useAction();
  const confirm = useConfirm();
  return (
    <Button variant="ghost" className="!h-8 !px-3 text-[13px]" disabled={pending} onClick={async () => {
      if (await confirm("Remove this reaction? The counts on the site update immediately.", "Remove")) await run(() => removeReaction(id), "Reaction removed.");
    }}>Remove</Button>
  );
}

export function RemoveNetwork({ ipHash, n }: { ipHash: string; n: number }) {
  const { run, pending } = useAction();
  const confirm = useConfirm();
  const t = useT();
  return (
    <Button variant="ghost" className="!h-8 !px-3 text-[13px]" disabled={pending || n === 0} onClick={async () => {
      if (await confirm(t("Remove all {n} reaction(s) from this network?", { n }), "Remove all")) await run(() => removeNetwork(ipHash), "Reactions removed.");
    }}>{`${t("Remove all")} (${n})`}</Button>
  );
}

const C_ADD = "var(--chart-1)", C_REM = "var(--chart-2)";
const fmt = new Intl.NumberFormat("en-GB");

/** New reactions and removals per period: one axis, bars with hover tooltip, table view. */
export function TrendChart({ data, bucket }: { data: { t: string; added: number; removed: number }[]; bucket: "day" | "week" | "month" }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const t = useT();
  const loc = useDateLocale();
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, [table]);
  const label = (iso: string, long = false) => {
    const d = new Date(iso);
    if (bucket === "month") return d.toLocaleDateString(loc, { month: long ? "long" : "short", year: long ? "numeric" : "2-digit" });
    return (bucket === "week" && long ? t("Week of") + " " : "") + d.toLocaleDateString(loc, { day: "numeric", month: "short" });
  };
  const H = 220, P = { l: 34, r: 8, t: 10, b: 26 };
  const iw = Math.max(10, w - P.l - P.r), ih = H - P.t - P.b;
  const max = Math.max(1, ...data.map((d) => Math.max(d.added, d.removed)));
  const nice = max <= 4 ? 4 : Math.ceil(max / 4) * 4;
  const slot = iw / Math.max(1, data.length);
  const bw = Math.max(2, Math.min(18, (slot - 6) / 2));
  const y = (v: number) => P.t + ih - (v / nice) * ih;
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(iw / 64))));
  const bar = (x: number, v: number, c: string) => {
    if (!v) return null;
    const h = Math.max(2, (v / nice) * ih), top = P.t + ih - h, r = Math.min(4, bw / 2, h);
    return <path d={`M${x},${P.t + ih}V${top + r}Q${x},${top} ${x + r},${top}H${x + bw - r}Q${x + bw},${top} ${x + bw},${top + r}V${P.t + ih}Z`} fill={c} />;
  };
  const h = hover != null ? data[hover] : null;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
        <div className="flex gap-4">
          <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: C_ADD }} />{t("New reactions")}</span>
          <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: C_REM }} />{t("Removed")}</span>
        </div>
        <button type="button" className="text-[var(--muted)] underline" onClick={() => setTable((v) => !v)}>{table ? t("Show chart") : t("Show as table")}</button>
      </div>
      {table ? (
        <div className="max-h-[300px] overflow-auto">
          <table className="w-full text-[14px] tabular-nums">
            <thead className="text-left text-[var(--muted)]"><tr><th className="py-1 font-normal">{t("Period")}</th><th className="text-right font-normal">{t("New")}</th><th className="text-right font-normal">{t("Removed")}</th></tr></thead>
            <tbody>{data.map((d) => <tr key={d.t} className="border-t border-[var(--line)]"><td className="py-1.5">{label(d.t, true)}</td><td className="text-right">{d.added}</td><td className="text-right">{d.removed}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div ref={box} className="relative">
          <svg width={w} height={H} role="img" aria-label={t("New and removed reactions, {n} periods", { n: data.length })} className="block"
            onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.floor((e.clientX - r.left - P.l) / slot); setHover(i >= 0 && i < data.length ? i : null); }}
            onPointerLeave={() => setHover(null)}>
            {[0, nice / 2, nice].map((v) => (
              <g key={v}>
                <line x1={P.l} x2={P.l + iw} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeDasharray={v ? "2 4" : undefined} />
                <text x={P.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{fmt.format(v)}</text>
              </g>
            ))}
            {data.map((d, i) => {
              const x0 = P.l + i * slot + (slot - bw * 2 - 2) / 2;
              return (
                <g key={d.t}>
                  {hover === i && <rect x={P.l + i * slot} y={P.t} width={slot} height={ih} fill="var(--line)" opacity={0.5} />}
                  {bar(x0, d.added, C_ADD)}
                  {bar(x0 + bw + 2, d.removed, C_REM)}
                  {i % every === 0 && <text x={P.l + i * slot + slot / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">{label(d.t)}</text>}
                </g>
              );
            })}
          </svg>
          {h && hover != null && (
            <div className="pointer-events-none absolute top-2 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-[13px] shadow-lg" style={{ left: Math.min(Math.max(P.l + hover * slot + slot + 8, 0), w - 170) }}>
              <p className="mb-1 text-[var(--muted)]">{label(h.t, true)}</p>
              <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-sm" style={{ background: C_ADD }} />{t("New")} <b className="ml-auto pl-4 tabular-nums">{h.added}</b></p>
              <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-sm" style={{ background: C_REM }} />{t("Removed")} <b className="ml-auto pl-4 tabular-nums">{h.removed}</b></p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
