"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSubscription, deletePlan, savePlan } from "@/lib/admin/subscription-actions";
import { Badge, Bilingual, Button, Card, Field, Input, Select, Toggle, useAction, useConfirm, useT } from "@/components/admin/ui";

type PlanRow = {
  id: number; nameEn: string; nameFr: string; descriptionEn: string; descriptionFr: string; featuresEn: string; featuresFr: string;
  requestsPerMonth: number | null; price: number | null; priceMga: number | null; active: boolean; sort: number;
};
const EMPTY: Omit<PlanRow, "id"> & { id: number | null } = { id: null, nameEn: "", nameFr: "", descriptionEn: "", descriptionFr: "", featuresEn: "", featuresFr: "", requestsPerMonth: null, price: null, priceMga: null, active: false, sort: 0 };
const num = (v: string) => (v.trim() === "" ? null : Math.max(0, Math.round(Number(v.replace(/[\s ]/g, "").replace(",", "."))) || 0));

function PlanForm({ initial, currency, onDone }: { initial: typeof EMPTY; currency: string; onDone: () => void }) {
  const t = useT();
  const [v, setV] = useState(initial);
  const { run, pending, fields } = useAction();
  const set = (p: Partial<typeof EMPTY>) => setV({ ...v, ...p });
  return (
    <form className="grid gap-4 rounded-xl border border-[var(--line)] p-4" data-testid="plan-form" onSubmit={(e) => { e.preventDefault(); run(() => savePlan(v), "Plan saved.", (r) => r.ok && onDone()); }}>
      <Bilingual label="Plan name" en={v.nameEn} fr={v.nameFr} onEn={(x) => set({ nameEn: x })} onFr={(x) => set({ nameFr: x })} errorEn={fields.nameEn} />
      <Bilingual label="Short description" multiline rows={2} en={v.descriptionEn} fr={v.descriptionFr} onEn={(x) => set({ descriptionEn: x })} onFr={(x) => set({ descriptionFr: x })} />
      <Bilingual label="What's included (one item per line)" multiline rows={4} en={v.featuresEn} fr={v.featuresFr} onEn={(x) => set({ featuresEn: x })} onFr={(x) => set({ featuresFr: x })} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("International price ({c}) per month", { c: currency })} hint="Empty = price on request.">
          <Input inputMode="numeric" value={v.price ?? ""} onChange={(e) => set({ price: num(e.target.value) })} data-testid="plan-price-intl" />
        </Field>
        <Field label="Madagascar price (Ar) per month" hint="Set separately, never converted. Empty = price on request.">
          <Input inputMode="numeric" value={v.priceMga ?? ""} onChange={(e) => set({ priceMga: num(e.target.value) })} data-testid="plan-price-mga" />
        </Field>
        <Field label="Requests per month (optional)" hint="Shown on the plan; you count the requests used each month.">
          <Input inputMode="numeric" value={v.requestsPerMonth ?? ""} onChange={(e) => { const n = num(e.target.value); set({ requestsPerMonth: n ? Math.min(n, 1000) : null }); }} data-testid="plan-requests" />
        </Field>
      </div>
      <div className="flex flex-wrap items-end gap-6">
        <Field label="Order" className="w-[120px]"><Input inputMode="numeric" value={v.sort} onChange={(e) => set({ sort: Math.min(1000, num(e.target.value) ?? 0) })} /></Field>
        <Toggle checked={v.active} onChange={(active) => set({ active })} label="Shown on the site (Services page)" />
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} data-testid="plan-save">{pending ? t("Saving…") : t("Save")}</Button>
        <Button type="button" variant="ghost" onClick={onDone}>{t("Cancel")}</Button>
      </div>
    </form>
  );
}

export function PlansManager({ plans, currency }: { plans: (PlanRow & { createdAt: string })[]; currency: string }) {
  const t = useT();
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const [edit, setEdit] = useState<number | "new" | null>(null);
  return (
    <Card title={t("Plans")} actions={edit === null ? <Button variant="ghost" className="!h-8" onClick={() => setEdit("new")} data-testid="plan-new">{t("New plan")}</Button> : undefined}>
      <div className="grid gap-3" data-testid="plans-admin">
        {edit === "new" && <PlanForm initial={EMPTY} currency={currency} onDone={() => setEdit(null)} />}
        {plans.length === 0 && edit !== "new" && <p className="text-[14px] text-[var(--muted)]">{t("No plan yet. Create one with your own content and prices: nothing is shown on the site until a plan is switched on.")}</p>}
        {plans.map((p) => edit === p.id ? <PlanForm key={p.id} initial={p} currency={currency} onDone={() => setEdit(null)} /> : (
          <div key={p.id} className="rounded-xl border border-[var(--line)] p-4 flex flex-wrap items-center justify-between gap-3" data-plan-row={p.id}>
            <div className="min-w-0">
              <p className="font-medium">{p.nameEn}{p.nameFr && p.nameFr !== p.nameEn ? <span className="text-[var(--muted)]"> · {p.nameFr}</span> : null}</p>
              <p className="text-[13px] text-[var(--muted)]">
                {p.price != null ? `${p.price} ${currency}` : t("International: on request")} · {p.priceMga != null ? `${p.priceMga.toLocaleString("fr-FR")} Ar` : t("Madagascar: on request")}
                {p.requestsPerMonth ? ` · ${t("{n} requests per month", { n: p.requestsPerMonth })}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {p.active ? <Badge tone="ok">On the site</Badge> : <Badge>Hidden</Badge>}
              <Button variant="ghost" className="!h-8" onClick={() => setEdit(p.id)}>{t("Edit")}</Button>
              <Button variant="ghost" className="!h-8" disabled={pending} data-testid="plan-delete"
                onClick={async () => { if (await confirm(t("Delete this plan?"))) run(() => deletePlan({ id: p.id }), "Plan deleted."); }}>{t("Delete")}</Button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function AddSubscriber({ plans }: { plans: { id: number; name: string }[] }) {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ planId: plans[0]?.id ?? 0, clientName: "", clientEmail: "", company: "", market: "intl" as "mg" | "intl", locale: "fr" as "en" | "fr" });
  const { run, pending, fields } = useAction();
  if (!open) return <Button variant="ghost" className="!h-8" onClick={() => setOpen(true)} data-testid="sub-add">{t("Add a subscriber")}</Button>;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-3" onClick={() => setOpen(false)}>
      <form role="dialog" aria-modal="true" aria-label={t("Add a subscriber")} onClick={(e) => e.stopPropagation()} data-testid="sub-add-form"
        className="w-full max-w-[560px] max-h-[92vh] overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] p-5 grid gap-4"
        onSubmit={(e) => { e.preventDefault(); run(() => createSubscription(v), "Subscriber added.", (r) => { if (r.ok && r.data) router.push(`/admin/subscriptions/${r.data}`); }); }}>
        <h2 className="text-[18px] font-semibold">{t("Add a subscriber")}</h2>
        <Field label="Plan"><Select value={v.planId} onChange={(e) => setV({ ...v, planId: Number(e.target.value) })}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
        <Field label="Client's name" error={fields.clientName}><Input name="clientName" value={v.clientName} onChange={(e) => setV({ ...v, clientName: e.target.value })} required /></Field>
        <Field label="Client's email" error={fields.clientEmail}><Input name="clientEmail" type="email" value={v.clientEmail} onChange={(e) => setV({ ...v, clientEmail: e.target.value })} required /></Field>
        <Field label="Company (optional)"><Input value={v.company} onChange={(e) => setV({ ...v, company: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Price list"><Select value={v.market} onChange={(e) => setV({ ...v, market: e.target.value as "mg" | "intl" })}><option value="intl">{t("International")}</option><option value="mg">{t("Madagascar (Ariary)")}</option></Select></Field>
          <Field label="Client's language"><Select value={v.locale} onChange={(e) => setV({ ...v, locale: e.target.value as "en" | "fr" })}><option value="fr">{t("French")}</option><option value="en">{t("English")}</option></Select></Field>
        </div>
        <div className="flex gap-2"><Button type="submit" disabled={pending}>{t("Add")}</Button><Button type="button" variant="ghost" onClick={() => setOpen(false)}>{t("Cancel")}</Button></div>
      </form>
    </div>
  );
}
