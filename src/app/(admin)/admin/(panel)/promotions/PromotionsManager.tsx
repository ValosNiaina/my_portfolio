"use client";
import { useEffect, useMemo, useState } from "react";
import { deletePromotion, savePromotion, setPromotionState } from "@/lib/admin/promotion-actions";
import { Badge, Bilingual, Button, Card, Empty, Field, Input, Select, Toggle, useAction, useConfirm, useDateLocale, useLang, useT } from "@/components/admin/ui";
import { formatMoney } from "@/lib/format";
import { applyDiscount, promoCovers, promoStatus, type PromoStatus, type PromotionRow } from "@/lib/pricing-core";

type Svc = { id: number; subcategoryId: number | null; nameEn: string; nameFr: string; price: number | null; priceMga: number | null; priceMode: "fixed" | "from" | "quote"; active: boolean };
type Cat = { id: number; titleEn: string; titleFr: string; subs: { id: number; titleEn: string; titleFr: string }[]; services: Svc[] };
type Draft = {
  id: number | null; name: string; descriptionEn: string; descriptionFr: string; discountPct: number | null;
  start: string; end: string; market: "all" | "mg" | "intl"; allServices: boolean; serviceIds: number[]; subcategoryIds: number[];
  state: "draft" | "on" | "off"; priority: number; showEndDate: boolean;
};

const TONE: Record<PromoStatus, "ok" | "info" | "muted" | "warn" | "danger"> = { active: "ok", scheduled: "info", draft: "muted", expired: "muted", disabled: "warn" };
const STATUS_LABEL: Record<PromoStatus, string> = { active: "Active", scheduled: "Scheduled", draft: "Draft", expired: "Expired", disabled: "Disabled" };
const MARKET_LABEL = { all: "All visitors", mg: "Madagascar only", intl: "International only" } as const;
const ORDER: PromoStatus[] = ["active", "scheduled", "draft", "disabled", "expired"];

/** <input type="datetime-local"> value in the admin's own time zone, and back to an ISO instant. */
const toLocal = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const toIso = (v: string) => (v ? new Date(v).toISOString() : "");

function blank(): Draft {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  const start = new Date(now.getTime() + 3600_000), end = new Date(start.getTime() + 7 * 86400_000);
  return { id: null, name: "", descriptionEn: "", descriptionFr: "", discountPct: null, start: toLocal(start), end: toLocal(end), market: "all",
    allServices: true, serviceIds: [], subcategoryIds: [], state: "on", priority: 0, showEndDate: true };
}
const fromRow = (p: PromotionRow): Draft => ({
  id: p.id, name: p.name, descriptionEn: p.descriptionEn, descriptionFr: p.descriptionFr, discountPct: p.discountPct,
  start: toLocal(p.startsAt), end: toLocal(p.endsAt), market: p.market as Draft["market"], allServices: p.allServices,
  serviceIds: p.serviceIds, subcategoryIds: p.subcategoryIds, state: p.state as Draft["state"], priority: p.priority, showEndDate: p.showEndDate,
});

/** Before/after prices of the covered services, in both markets. */
function Preview({ d, cats, currency }: { d: Draft; cats: Cat[]; currency: string }) {
  const t = useT();
  const ln = useLang();
  const pct = d.discountPct ?? 0;
  const list = cats.flatMap((c) => c.services).filter((s) => promoCovers({ ...d }, s));
  const cell = (base: number | null, mode: string, cur: string, applies: boolean) => {
    if (base == null || mode === "quote") return <span className="text-[var(--muted)]">{t("On quote")}</span>;
    if (!applies || !pct) return <span>{formatMoney(base, cur, ln)}</span>;
    return <span><del className="text-[var(--muted)]">{formatMoney(base, cur, ln)}</del> <strong>{formatMoney(applyDiscount(base, pct), cur, ln)}</strong></span>;
  };
  if (!list.length) return <p className="text-[13px] text-[var(--muted)]">{t("No service selected yet.")}</p>;
  return (
    <div className="overflow-x-auto" data-testid="promo-preview">
      <table className="w-full text-[14px] tabular-nums">
        <thead><tr className="text-left text-[12px] text-[var(--muted)]">
          <th className="py-1.5 pr-3 font-medium">{t("Service")}</th>
          <th className="py-1.5 pr-3 font-medium">{t("International")} ({currency})</th>
          <th className="py-1.5 font-medium">{t("Madagascar")} (Ar)</th>
        </tr></thead>
        <tbody>
          {list.slice(0, 40).map((s) => (
            <tr key={s.id} className="border-t border-[var(--line)]">
              <td className="py-1.5 pr-3">{ln === "fr" ? s.nameFr || s.nameEn : s.nameEn}{!s.active && <span className="text-[var(--muted)]"> · {t("Inactive")}</span>}</td>
              <td className="py-1.5 pr-3" data-preview="intl">{cell(s.price, s.priceMode, currency, d.market !== "mg")}</td>
              <td className="py-1.5" data-preview="mg">{cell(s.priceMga, s.priceMode, "MGA", d.market !== "intl")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {list.length > 40 && <p className="text-[12px] text-[var(--muted)] mt-2">{t("…and {n} more.", { n: list.length - 40 })}</p>}
    </div>
  );
}

function Editor({ initial, cats, currency, onClose }: { initial: Draft; cats: Cat[]; currency: string; onClose: () => void }) {
  const [d, setD] = useState(initial);
  const { run, pending, fields } = useAction();
  const t = useT();
  const ln = useLang();
  const set = (x: Partial<Draft>) => setD((v) => ({ ...v, ...x }));
  const toggle = (k: "serviceIds" | "subcategoryIds", id: number) =>
    set({ [k]: d[k].includes(id) ? d[k].filter((x) => x !== id) : [...d[k], id] });
  const name = (x: { titleEn?: string; titleFr?: string; nameEn?: string; nameFr?: string }) =>
    ln === "fr" ? x.titleFr || x.nameFr || x.titleEn || x.nameEn : x.titleEn || x.nameEn;
  const save = () => run(() => savePromotion({
    id: d.id, name: d.name, descriptionEn: d.descriptionEn, descriptionFr: d.descriptionFr, discountPct: d.discountPct ?? NaN,
    startsAt: toIso(d.start), endsAt: toIso(d.end), market: d.market, allServices: d.allServices, serviceIds: d.serviceIds, subcategoryIds: d.subcategoryIds,
    state: d.state, priority: d.priority, showEndDate: d.showEndDate,
  }), "Promotion saved.", onClose);
  return (
    <Card title={d.id ? t("Edit promotion") : t("New promotion")} className="border-[var(--accent)]">
      <div className="grid gap-5" data-testid="promo-editor">
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Field label="Name" error={fields.name} hint="Shown on the website next to the discount, e.g. “Back to school offer”.">
            <Input value={d.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} data-field="name" />
          </Field>
          <Field label="Discount (%)" error={fields.discountPct} hint="Price × (1 − % / 100), rounded.">
            <Input type="number" min={1} max={100} inputMode="numeric" value={d.discountPct ?? ""} data-field="pct"
              onChange={(e) => set({ discountPct: e.target.value === "" ? null : Math.round(Number(e.target.value)) })} />
          </Field>
        </div>
        <Bilingual label="Short description (optional)" en={d.descriptionEn} fr={d.descriptionFr}
          onEn={(x) => set({ descriptionEn: x })} onFr={(x) => set({ descriptionFr: x })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Starts" error={fields.startsAt} hint="Your local time.">
            <Input type="datetime-local" value={d.start} onChange={(e) => set({ start: e.target.value })} data-field="start" />
          </Field>
          <Field label="Ends" error={fields.endsAt} hint="Your local time.">
            <Input type="datetime-local" value={d.end} onChange={(e) => set({ end: e.target.value })} data-field="end" />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Target market">
            <Select value={d.market} onChange={(e) => set({ market: e.target.value as Draft["market"] })} data-field="market">
              {(["all", "mg", "intl"] as const).map((m) => <option key={m} value={m}>{t(MARKET_LABEL[m])}</option>)}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={d.state} onChange={(e) => set({ state: e.target.value as Draft["state"] })} data-field="state">
              <option value="draft">{t("Draft (not on the website)")}</option>
              <option value="on">{t("Enabled (runs between its dates)")}</option>
              <option value="off">{t("Disabled")}</option>
            </Select>
          </Field>
          <Field label="Priority" hint="If two promotions cover the same service, the higher priority applies.">
            <Input type="number" min={0} max={100} value={d.priority} onChange={(e) => set({ priority: Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))) })} />
          </Field>
        </div>
        <Toggle checked={d.showEndDate} onChange={(x) => set({ showEndDate: x })} label="Show the end date (countdown in the last 48 hours)" />
        <div className="grid gap-3">
          <Toggle checked={d.allServices} onChange={(x) => set({ allServices: x })} label="Applies to all services" />
          {!d.allServices && (
            <div className="grid gap-4 max-h-[420px] overflow-y-auto rounded-lg border border-[var(--line)] p-4" data-testid="promo-targets">
              {cats.map((c) => (
                <div key={c.id}>
                  <p className="font-semibold text-[14px] mb-2">{name(c)}</p>
                  {c.subs.length > 0 && (
                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 mb-2">
                      {c.subs.map((s) => (
                        <label key={s.id} className="inline-flex items-center gap-2 text-[14px]">
                          <input type="checkbox" checked={d.subcategoryIds.includes(s.id)} onChange={() => toggle("subcategoryIds", s.id)} data-sub={s.id} />
                          <span>{t("Whole subcategory:")} {name(s)}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-x-5 gap-y-1.5">
                    {c.services.map((s) => (
                      <label key={s.id} className="inline-flex items-center gap-2 text-[13px] text-[var(--muted)]">
                        <input type="checkbox" checked={d.serviceIds.includes(s.id) || (s.subcategoryId != null && d.subcategoryIds.includes(s.subcategoryId))}
                          disabled={s.subcategoryId != null && d.subcategoryIds.includes(s.subcategoryId)} onChange={() => toggle("serviceIds", s.id)} data-svc={s.id} />
                        <span>{name(s)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {fields.serviceIds && <p className="text-[13px] text-[var(--danger-text)]">{t(fields.serviceIds)}</p>}
        </div>
        <div>
          <p className="text-[13px] font-medium mb-2">{t("Preview")}</p>
          <Preview d={d} cats={cats} currency={currency} />
        </div>
        <div className="flex gap-2">
          <Button disabled={pending} onClick={save} data-testid="promo-save">{pending ? "Saving…" : "Save promotion"}</Button>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </Card>
  );
}

export function PromotionsManager({ promos, cats, currency, pricesVisible }: { promos: PromotionRow[]; cats: Cat[]; currency: string; pricesVisible: boolean }) {
  const t = useT();
  const ln = useLang();
  const loc = useDateLocale();
  const { run, pending } = useAction();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [fStatus, setFStatus] = useState<PromoStatus | "">("");
  const [fMarket, setFMarket] = useState<"" | "all" | "mg" | "intl">("");
  const [fService, setFService] = useState<number | "">("");
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(id); }, []);
  const svcs = useMemo(() => cats.flatMap((c) => c.services), [cats]);

  const rows = promos
    .map((p) => ({ p, status: promoStatus(p, now) }))
    .filter(({ p, status }) => (!fStatus || status === fStatus) && (!fMarket || p.market === fMarket)
      && (fService === "" || promoCovers(p, svcs.find((s) => s.id === fService) ?? { id: -1, subcategoryId: null })))
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || +b.p.startsAt - +a.p.startsAt);
  const when = (d: Date) => d.toLocaleString(loc, { dateStyle: "medium", timeStyle: "short" });
  const scope = (p: PromotionRow) => {
    if (p.allServices) return t("All services");
    const subNames = cats.flatMap((c) => c.subs).filter((s) => p.subcategoryIds.includes(s.id)).map((s) => (ln === "fr" ? s.titleFr || s.titleEn : s.titleEn));
    const n = p.serviceIds.length;
    return [...subNames, n ? t(n === 1 ? "{n} service" : "{n} services", { n }) : ""].filter(Boolean).join(" · ");
  };

  return (
    <div className="grid gap-5">
      {!pricesVisible && (
        <Card><p className="text-[14px]">{t("Prices are hidden on the website (Services & pricing), so promotions are not shown to visitors until prices are visible again.")}</p></Card>
      )}
      {editing ? (
        <Editor key={editing.id ?? "new"} initial={editing} cats={cats} currency={currency} onClose={() => setEditing(null)} />
      ) : (
        <div><Button onClick={() => setEditing(blank())} data-testid="promo-new">+ {t("New promotion")}</Button></div>
      )}
      <Card title={t("All promotions")} actions={
        <div className="flex flex-wrap gap-2">
          <Select className="!w-auto" value={fStatus} onChange={(e) => setFStatus(e.target.value as PromoStatus | "")} aria-label={t("Status")} data-filter="status">
            <option value="">{t("All statuses")}</option>
            {ORDER.map((s) => <option key={s} value={s}>{t(STATUS_LABEL[s])}</option>)}
          </Select>
          <Select className="!w-auto" value={fMarket} onChange={(e) => setFMarket(e.target.value as typeof fMarket)} aria-label={t("Target market")} data-filter="market">
            <option value="">{t("All markets")}</option>
            {(["all", "mg", "intl"] as const).map((m) => <option key={m} value={m}>{t(MARKET_LABEL[m])}</option>)}
          </Select>
          <Select className="!w-auto max-w-[240px]" value={fService} onChange={(e) => setFService(e.target.value ? Number(e.target.value) : "")} aria-label={t("Service")} data-filter="service">
            <option value="">{t("All services")}</option>
            {cats.map((c) => (
              <optgroup key={c.id} label={ln === "fr" ? c.titleFr || c.titleEn : c.titleEn}>
                {c.services.map((s) => <option key={s.id} value={s.id}>{ln === "fr" ? s.nameFr || s.nameEn : s.nameEn}</option>)}
              </optgroup>
            ))}
          </Select>
        </div>
      }>
        {rows.length === 0 ? (
          <Empty text={promos.length ? "No promotion matches these filters." : "No promotion yet. Create one to show a discount on the website."} />
        ) : (
          <ul className="divide-y divide-[var(--line)]" data-testid="promo-list">
            {rows.map(({ p, status }) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-3" data-promo-row={p.id} data-status={status}>
                <span className="text-[22px] font-semibold tabular-nums w-[72px]">−{p.discountPct}%</span>
                <span className="flex-1 min-w-[220px]">
                  <span className="font-medium">{p.name}</span> <Badge tone={TONE[status]}>{STATUS_LABEL[status]}</Badge>
                  {p.priority > 0 && <span className="text-[12px] text-[var(--muted)]"> · {t("priority {n}", { n: p.priority })}</span>}
                  <span className="block text-[13px] text-[var(--muted)]">
                    {when(p.startsAt)} → {when(p.endsAt)} · {t(MARKET_LABEL[p.market as keyof typeof MARKET_LABEL])} · {scope(p)}
                  </span>
                </span>
                <Button variant="ghost" className="!h-8" onClick={() => setEditing(fromRow(p))}>Edit</Button>
                {p.state === "on" ? (
                  <Button variant="ghost" className="!h-8" disabled={pending} onClick={() => run(() => setPromotionState({ id: p.id, state: "off" }), "Promotion disabled.")}>Deactivate</Button>
                ) : (
                  <Button variant="ghost" className="!h-8" disabled={pending} data-activate={p.id} onClick={() => run(() => setPromotionState({ id: p.id, state: "on" }), "Promotion enabled.")}>Activate</Button>
                )}
                <Button variant="ghost" className="!h-8" disabled={pending} onClick={async () => {
                  if (await confirm(t("Delete the promotion “{name}”? Orders already placed keep their price.", { name: p.name }))) run(() => deletePromotion({ id: p.id }), "Promotion deleted.");
                }}>Delete</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
