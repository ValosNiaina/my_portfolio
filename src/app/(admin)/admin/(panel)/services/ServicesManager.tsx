"use client";
import { useState } from "react";
import type { CatalogView, ServiceRow, SubRow } from "@/lib/data";
import {
  deleteCategory, deleteService, deleteSubcategory, reorder, saveCategory, saveService, saveSubcategory,
} from "@/lib/admin/service-actions";
import { Badge, Bilingual, Button, Card, Field, Input, Select, Toggle, useAction, useConfirm, useLang, useT } from "@/components/admin/ui";
import type { T } from "@/lib/admin/i18n";
import { formatMoney } from "@/lib/format";
import { quoteService, type Market, type PromotionRow } from "@/lib/pricing-core";

type Cat = CatalogView[number];
type SvcDraft = Omit<ServiceRow, "id" | "sort"> & { id: number | null };

const amount = (n: number | null, mode: string, cur: string, t: T, ln: "en" | "fr") =>
  n == null || mode === "quote" ? null : `${mode === "from" ? t("from") + " " : ""}${formatMoney(n, cur, ln)}`;

/** Both market prices of a service, with the promotion running now (if any) and the resulting price. */
function PriceCell({ s, cur, promos }: { s: ServiceRow; cur: string; promos: PromotionRow[] }) {
  const t = useT();
  const ln = useLang();
  if (s.priceMode === "quote") return <span className="text-[14px] text-[var(--muted)]">{t("On quote")}</span>;
  const one = (market: Market, currency: string, label: string) => {
    const base = market === "mg" ? s.priceMga : s.price;
    const q = quoteService(s, market, promos);
    return (
      <span className="whitespace-nowrap" data-market={market}>
        <span className="text-[11px] uppercase tracking-wide text-[var(--muted)] mr-1">{label}</span>
        {base == null ? <span className="text-[var(--muted)]">{t("On quote")}</span> : q.promo ? (
          <>
            <del className="text-[var(--muted)]">{amount(base, s.priceMode, currency, t, ln)}</del>{" "}
            <span className="font-medium">{amount(q.price, s.priceMode, currency, t, ln)}</span>{" "}
            <Badge tone="ok">−{q.promo.pct}% · {q.promo.name}</Badge>
          </>
        ) : <span className="font-medium">{amount(base, s.priceMode, currency, t, ln)}</span>}
      </span>
    );
  };
  return (
    <span className="flex flex-col items-end gap-0.5 text-[14px] tabular-nums">
      {one("intl", cur, "INT")}
      {one("mg", "MGA", "MG")}
    </span>
  );
}

/** Optional "from" price per market for a category or subcategory (shown instead of the cheapest service). */
function FromPrices({ v, set, currency }: { v: { fromPrice: number | null; fromPriceMga: number | null }; set: (x: { fromPrice: number | null; fromPriceMga: number | null }) => void; currency: string }) {
  const t = useT();
  const num = (x: string) => (x === "" ? null : Math.max(0, Math.round(Number(x))));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={`${t("“From” price, international")} (${currency})`} hint="Optional. Empty = cheapest service is shown.">
        <Input type="number" min={0} inputMode="numeric" value={v.fromPrice ?? ""} onChange={(e) => set({ ...v, fromPrice: num(e.target.value) })} />
      </Field>
      <Field label={`${t("“From” price, Madagascar")} (Ar)`} hint="Optional. Empty = cheapest service is shown.">
        <Input type="number" min={0} inputMode="numeric" value={v.fromPriceMga ?? ""} onChange={(e) => set({ ...v, fromPriceMga: num(e.target.value) })} />
      </Field>
    </div>
  );
}

function Arrows({ onUp, onDown, up, down }: { onUp: () => void; onDown: () => void; up: boolean; down: boolean }) {
  const t = useT();
  return (
    <span className="inline-flex flex-col leading-none">
      <button type="button" aria-label={t("Move up")} disabled={!up} onClick={onUp} className="px-1.5 disabled:opacity-25">▲</button>
      <button type="button" aria-label={t("Move down")} disabled={!down} onClick={onDown} className="px-1.5 disabled:opacity-25">▼</button>
    </span>
  );
}

function ServiceEditor({ draft, subs, onClose, currency }: { draft: SvcDraft; subs: SubRow[]; onClose: () => void; currency: string }) {
  const [v, setV] = useState(draft);
  const { run, pending, fields } = useAction();
  const t = useT();
  const ln = useLang();
  return (
    <div className="rounded-lg border border-[var(--accent)] bg-[var(--bg)] p-4 grid gap-4 my-2">
      <Bilingual label="Service name" en={v.nameEn} fr={v.nameFr} errorEn={fields.nameEn} errorFr={fields.nameFr}
        onEn={(x) => setV({ ...v, nameEn: x })} onFr={(x) => setV({ ...v, nameFr: x })} />
      <Bilingual label="Description" multiline rows={2} en={v.descriptionEn} fr={v.descriptionFr}
        onEn={(x) => setV({ ...v, descriptionEn: x })} onFr={(x) => setV({ ...v, descriptionFr: x })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Price display">
          <Select value={v.priceMode} onChange={(e) => setV({ ...v, priceMode: e.target.value as SvcDraft["priceMode"] })}>
            <option value="quote">{t("On quote (no price shown)")}</option>
            <option value="fixed">{t("Fixed price")}</option>
            <option value="from">{t("Starting at (“from …”)")}</option>
          </Select>
        </Field>
        <Field label="Subcategory">
          <Select value={v.subcategoryId ?? ""} onChange={(e) => setV({ ...v, subcategoryId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">— {t("None")} —</option>
            {subs.map((s) => <option key={s.id} value={s.id}>{ln === "fr" ? s.titleFr || s.titleEn : s.titleEn}</option>)}
          </Select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`${t("International price")} (${currency})`} error={fields.price} hint={v.priceMode === "quote" ? "Kept, but not shown while “On quote” is chosen." : "Visitors outside Madagascar. Whole amount. Empty = on quote."}>
          <Input type="number" min={0} inputMode="numeric" value={v.price ?? ""} data-field="price"
            onChange={(e) => setV({ ...v, price: e.target.value === "" ? null : Math.max(0, Math.round(Number(e.target.value))) })} aria-invalid={!!fields.price} />
        </Field>
        <Field label={`${t("Madagascar price")} (Ar)`} error={fields.priceMga} hint={v.priceMode === "quote" ? "Kept, but not shown while “On quote” is chosen." : "Visitors in Madagascar. Whole amount in Ariary, not converted. Empty = on quote."}>
          <Input type="number" min={0} inputMode="numeric" value={v.priceMga ?? ""} data-field="priceMga"
            onChange={(e) => setV({ ...v, priceMga: e.target.value === "" ? null : Math.max(0, Math.round(Number(e.target.value))) })} aria-invalid={!!fields.priceMga} />
        </Field>
      </div>
      <Bilingual label="Delivery time" en={v.deliveryEn} fr={v.deliveryFr} hint="Optional, e.g. “5 days” / “5 jours”."
        onEn={(x) => setV({ ...v, deliveryEn: x })} onFr={(x) => setV({ ...v, deliveryFr: x })} />
      <Toggle checked={v.active} onChange={(x) => setV({ ...v, active: x })} label="Active (visible and orderable)" />
      <div className="flex gap-2">
        <Button disabled={pending} onClick={() => run(() => saveService(v), "Service saved.", onClose)}>{pending ? "Saving…" : "Save service"}</Button>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
      </div>
    </div>
  );
}

function ServiceList({ list, cat, sub, currency, promos }: { list: ServiceRow[]; cat: Cat; sub: SubRow | null; currency: string; promos: PromotionRow[] }) {
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const { run, pending } = useAction();
  const confirm = useConfirm();
  const t = useT();
  const blank: SvcDraft = { id: null, categoryId: cat.id, subcategoryId: sub?.id ?? null, nameEn: "", nameFr: "", descriptionEn: "", descriptionFr: "",
    price: null, priceMga: null, priceMode: "quote", deliveryEn: "", deliveryFr: "", active: true };
  const move = (i: number, d: number) => {
    const ids = list.map((s) => s.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    run(() => reorder({ kind: "service", ids }), "Order saved.");
  };
  return (
    <div>
      <ul className="divide-y divide-[var(--line)]">
        {list.map((s, i) =>
          editing === s.id ? (
            <li key={s.id}><ServiceEditor draft={s} subs={cat.subs} currency={currency} onClose={() => setEditing(null)} /></li>
          ) : (
            <li key={s.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <Arrows up={i > 0 && !pending} down={i < list.length - 1 && !pending} onUp={() => move(i, -1)} onDown={() => move(i, 1)} />
              <span className="flex-1 min-w-[160px]">
                {s.nameEn}<span className="text-[var(--muted)] text-[13px]"> · {s.nameFr}</span>
              </span>
              <PriceCell s={s} cur={currency} promos={promos} />
              {!s.active && <Badge>Inactive</Badge>}
              <Button variant="ghost" className="!h-8" onClick={() => setEditing(s.id)}>Edit</Button>
              <Button variant="ghost" className="!h-8" disabled={pending} onClick={async () => {
                if (await confirm(t("Delete the service “{name}”?", { name: s.nameEn }))) run(() => deleteService({ id: s.id }), "Service deleted.");
              }}>Delete</Button>
            </li>
          ),
        )}
      </ul>
      {editing === "new" ? (
        <ServiceEditor draft={blank} subs={cat.subs} currency={currency} onClose={() => setEditing(null)} />
      ) : (
        <Button variant="ghost" className="!h-8 mt-2" onClick={() => setEditing("new")}>+ Add service</Button>
      )}
    </div>
  );
}

function SubBlock({ sub, cat, currency, promos, index, total, onMove }: { sub: Cat["subs"][number]; cat: Cat; currency: string; promos: PromotionRow[]; index: number; total: number; onMove: (d: number) => void }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(sub);
  const { run, pending, fields } = useAction();
  const confirm = useConfirm();
  const t = useT();
  const ln = useLang();
  const desc = ln === "fr" ? sub.descriptionFr || sub.descriptionEn : sub.descriptionEn;
  return (
    <div className="rounded-lg border border-[var(--line)] p-4">
      <div className="flex flex-wrap items-start gap-3 mb-3">
        <Arrows up={index > 0} down={index < total - 1} onUp={() => onMove(-1)} onDown={() => onMove(1)} />
        <div className="flex-1 min-w-[200px]">
          <p className="font-semibold">{sub.titleEn} <span className="font-normal text-[var(--muted)]">· {sub.titleFr}</span></p>
          {desc && <p className="text-[13px] text-[var(--muted)]">{desc}</p>}
        </div>
        <Button variant="ghost" className="!h-8" onClick={() => setEdit(!edit)}>{edit ? "Close" : "Edit subcategory"}</Button>
        <Button variant="ghost" className="!h-8" disabled={pending} onClick={async () => {
          if (await confirm(t("Delete the subcategory “{name}” and its {n} service(s)?", { name: sub.titleEn, n: sub.services.length }))) run(() => deleteSubcategory({ id: sub.id }), "Subcategory deleted.");
        }}>Delete</Button>
      </div>
      {edit && (
        <div className="grid gap-4 mb-4 rounded-lg bg-[var(--bg)] p-4">
          <Bilingual label="Title" en={v.titleEn} fr={v.titleFr} errorEn={fields.titleEn} errorFr={fields.titleFr} onEn={(x) => setV({ ...v, titleEn: x })} onFr={(x) => setV({ ...v, titleFr: x })} />
          <Bilingual label="Description" multiline rows={2} en={v.descriptionEn} fr={v.descriptionFr} onEn={(x) => setV({ ...v, descriptionEn: x })} onFr={(x) => setV({ ...v, descriptionFr: x })} />
          <FromPrices v={v} set={(x) => setV({ ...v, ...x })} currency={currency} />
          <div><Button disabled={pending} onClick={() => run(() => saveSubcategory({ id: v.id, categoryId: cat.id, titleEn: v.titleEn, titleFr: v.titleFr, descriptionEn: v.descriptionEn, descriptionFr: v.descriptionFr, fromPrice: v.fromPrice, fromPriceMga: v.fromPriceMga }), "Subcategory saved.", () => setEdit(false))}>Save subcategory</Button></div>
        </div>
      )}
      <ServiceList list={sub.services} cat={cat} sub={sub} currency={currency} promos={promos} />
    </div>
  );
}

function CategoryCard({ cat, currency, promos, index, total, onMove }: { cat: Cat; currency: string; promos: PromotionRow[]; index: number; total: number; onMove: (d: number) => void }) {
  const [open, setOpen] = useState(index === 0);
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(cat);
  const [newSub, setNewSub] = useState<{ titleEn: string; titleFr: string; descriptionEn: string; descriptionFr: string } | null>(null);
  const { run, pending, fields } = useAction();
  const confirm = useConfirm();
  const t = useT();
  const ln = useLang();
  const count = cat.subs.reduce((n, s) => n + s.services.length, 0) + cat.loose.length;
  const moveSub = (i: number, d: number) => {
    const ids = cat.subs.map((s) => s.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    run(() => reorder({ kind: "subcategory", ids }), "Order saved.");
  };
  return (
    <Card
      title={
        <span className="flex items-center gap-3">
          <Arrows up={index > 0} down={index < total - 1} onUp={() => onMove(-1)} onDown={() => onMove(1)} />
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="text-left">
            {ln === "fr" ? cat.titleFr || cat.titleEn : cat.titleEn} <span className="text-[14px] font-normal text-[var(--muted)]">· {t("{n} services", { n: count })}</span>
          </button>
          {!cat.active && <Badge>Hidden</Badge>}
        </span>
      }
      actions={
        <>
          <Button variant="ghost" className="!h-8" onClick={() => { setOpen(true); setEdit(!edit); }}>{edit ? "Close" : "Edit category"}</Button>
          <Button variant="ghost" className="!h-8" onClick={() => setOpen(!open)}>{open ? "Collapse" : "Expand"}</Button>
        </>
      }
    >
      {open && (
        <div className="grid gap-4">
          {edit && (
            <div className="grid gap-4 rounded-lg bg-[var(--bg)] p-4">
              <Bilingual label="Title" en={v.titleEn} fr={v.titleFr} errorEn={fields.titleEn} onEn={(x) => setV({ ...v, titleEn: x })} onFr={(x) => setV({ ...v, titleFr: x })} />
              <Bilingual label="Summary" multiline rows={2} en={v.summaryEn} fr={v.summaryFr} onEn={(x) => setV({ ...v, summaryEn: x })} onFr={(x) => setV({ ...v, summaryFr: x })} />
              <div className="grid gap-4 sm:grid-cols-2 items-end">
                <Field label="Slug (used in links)" error={fields.slug}><Input value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value })} /></Field>
                <Toggle checked={v.active} onChange={(x) => setV({ ...v, active: x })} label="Visible on the website" />
              </div>
              <FromPrices v={v} set={(x) => setV({ ...v, ...x })} currency={currency} />
              <div className="flex flex-wrap gap-2">
                <Button disabled={pending} onClick={() => run(() => saveCategory({ id: v.id, slug: v.slug, titleEn: v.titleEn, titleFr: v.titleFr, summaryEn: v.summaryEn, summaryFr: v.summaryFr, active: v.active, fromPrice: v.fromPrice, fromPriceMga: v.fromPriceMga }), "Category saved.", () => setEdit(false))}>Save category</Button>
                <Button variant="danger" disabled={pending} onClick={async () => {
                  if (await confirm(t("Delete the category “{name}” with all its subcategories and {n} services? Projects in this category will become uncategorised.", { name: cat.titleEn, n: count }))) run(() => deleteCategory({ id: cat.id }), "Category deleted.");
                }}>Delete category</Button>
              </div>
            </div>
          )}
          {cat.subs.map((s, i) => (
            <SubBlock key={s.id} sub={s} cat={cat} currency={currency} promos={promos} index={i} total={cat.subs.length} onMove={(d) => moveSub(i, d)} />
          ))}
          <div className="rounded-lg border border-dashed border-[var(--line)] p-4">
            <p className="text-[13px] text-[var(--muted)] mb-2">{cat.subs.length ? t("Services without a subcategory") : t("Services")}</p>
            <ServiceList list={cat.loose} cat={cat} sub={null} currency={currency} promos={promos} />
          </div>
          {newSub ? (
            <div className="grid gap-4 rounded-lg bg-[var(--bg)] p-4">
              <Bilingual label="New subcategory title" en={newSub.titleEn} fr={newSub.titleFr} errorEn={fields.titleEn} errorFr={fields.titleFr}
                onEn={(x) => setNewSub({ ...newSub, titleEn: x })} onFr={(x) => setNewSub({ ...newSub, titleFr: x })} />
              <Bilingual label="Description" multiline rows={2} en={newSub.descriptionEn} fr={newSub.descriptionFr}
                onEn={(x) => setNewSub({ ...newSub, descriptionEn: x })} onFr={(x) => setNewSub({ ...newSub, descriptionFr: x })} />
              <div className="flex gap-2">
                <Button disabled={pending} onClick={() => run(() => saveSubcategory({ id: null, categoryId: cat.id, ...newSub }), "Subcategory added.", () => setNewSub(null))}>Add subcategory</Button>
                <Button variant="ghost" onClick={() => setNewSub(null)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <div><Button variant="ghost" onClick={() => setNewSub({ titleEn: "", titleFr: "", descriptionEn: "", descriptionFr: "" })}>+ Add subcategory</Button></div>
          )}
        </div>
      )}
    </Card>
  );
}

export function ServicesManager({ catalog, currency, promos }: { catalog: CatalogView; currency: string; promos: PromotionRow[] }) {
  const { run, pending, fields } = useAction();
  const [newCat, setNewCat] = useState<{ slug: string; titleEn: string; titleFr: string } | null>(null);
  const moveCat = (i: number, d: number) => {
    const ids = catalog.map((c) => c.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    run(() => reorder({ kind: "category", ids }), "Order saved.");
  };
  return (
    <div className="grid gap-5">
      {catalog.map((c, i) => <CategoryCard key={c.id} cat={c} currency={currency} promos={promos} index={i} total={catalog.length} onMove={(d) => moveCat(i, d)} />)}
      {newCat ? (
        <Card title="New category">
          <div className="grid gap-4">
            <Bilingual label="Title" en={newCat.titleEn} fr={newCat.titleFr} errorEn={fields.titleEn} errorFr={fields.titleFr}
              onEn={(x) => setNewCat({ ...newCat, titleEn: x, slug: newCat.slug || x.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) })}
              onFr={(x) => setNewCat({ ...newCat, titleFr: x })} />
            <Field label="Slug" error={fields.slug}><Input value={newCat.slug} onChange={(e) => setNewCat({ ...newCat, slug: e.target.value })} /></Field>
            <div className="flex gap-2">
              <Button disabled={pending} onClick={() => run(() => saveCategory({ id: null, ...newCat, summaryEn: "", summaryFr: "", active: true }), "Category added.", () => setNewCat(null))}>Add category</Button>
              <Button variant="ghost" onClick={() => setNewCat(null)}>Cancel</Button>
            </div>
          </div>
        </Card>
      ) : (
        <div><Button variant="ghost" onClick={() => setNewCat({ slug: "", titleEn: "", titleFr: "" })}>+ Add category</Button></div>
      )}
    </div>
  );
}
