"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClientProject, linkOptions, updateClientProject } from "@/lib/admin/review-actions";
import { Button, Field, Input, Select, Textarea, useAction, useT } from "@/components/admin/ui";

export type Details = { title: string; clientName: string; clientEmail: string; lang: "en" | "fr"; intro: string; orderId: number | null; quoteId: number | null };
const EMPTY: Details = { title: "", clientName: "", clientEmail: "", lang: "en", intro: "", orderId: null, quoteId: null };
type Options = { orders: { id: number; ref: string; name: string }[]; quotes: { id: number; number: string; client: string; title: string }[] };

export function DetailsForm({ id, initial = EMPTY, onDone }: { id?: number; initial?: Details; onDone?: (id: number) => void }) {
  const t = useT();
  const [v, setV] = useState<Details>(initial);
  const [opts, setOpts] = useState<Options>({ orders: [], quotes: [] });
  const { run, pending, fields } = useAction();
  useEffect(() => { linkOptions({}).then((r) => { if (r.ok && r.data) setOpts(r.data as Options); }); }, []);
  const set = (p: Partial<Details>) => setV({ ...v, ...p });
  const fromOrder = (oid: number | null) => {
    const o = opts.orders.find((x) => x.id === oid);
    set({ orderId: oid, ...(o && !v.clientName ? { clientName: o.name } : {}) });
  };
  return (
    <form className="grid gap-4" data-testid="client-project-form" onSubmit={(e) => {
      e.preventDefault();
      if (id) run(() => updateClientProject({ id, ...v }), "Saved.", () => onDone?.(id));
      else run(() => createClientProject(v), "Client project created.", (r) => { if (r.ok && r.data) onDone?.(Number(r.data)); });
    }}>
      <Field label="Project title" error={fields.title} hint="Seen by the client. Example: Brand identity · Akata">
        <Input name="title" value={v.title} onChange={(e) => set({ title: e.target.value })} aria-invalid={!!fields.title} required maxLength={160} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Client's name" error={fields.clientName}><Input name="clientName" value={v.clientName} onChange={(e) => set({ clientName: e.target.value })} maxLength={120} /></Field>
        <Field label="Client's email" error={fields.clientEmail} hint="To email the private link. Optional.">
          <Input name="clientEmail" type="email" value={v.clientEmail} onChange={(e) => set({ clientEmail: e.target.value })} aria-invalid={!!fields.clientEmail} maxLength={200} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Language of the review page">
          <Select name="lang" value={v.lang} onChange={(e) => set({ lang: e.target.value as "en" | "fr" })}>
            <option value="en">{t("English")}</option><option value="fr">{t("French")}</option>
          </Select>
        </Field>
        <Field label="Linked request (optional)">
          <Select name="orderId" value={v.orderId ?? ""} onChange={(e) => fromOrder(e.target.value ? Number(e.target.value) : null)}>
            <option value="">{t("None")}</option>
            {opts.orders.map((o) => <option key={o.id} value={o.id}>{o.ref} · {o.name}</option>)}
            {v.orderId && !opts.orders.some((o) => o.id === v.orderId) && <option value={v.orderId}>#{v.orderId}</option>}
          </Select>
        </Field>
        <Field label="Linked quote (optional)">
          <Select name="quoteId" value={v.quoteId ?? ""} onChange={(e) => set({ quoteId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">{t("None")}</option>
            {opts.quotes.map((q) => <option key={q.id} value={q.id}>{q.number} · {q.client || q.title}</option>)}
            {v.quoteId && !opts.quotes.some((q) => q.id === v.quoteId) && <option value={v.quoteId}>#{v.quoteId}</option>}
          </Select>
        </Field>
      </div>
      <Field label="Message on the review page (optional)" hint="Shown at the top of the client's page, e.g. what to look at.">
        <Textarea name="intro" rows={3} value={v.intro} onChange={(e) => set({ intro: e.target.value })} maxLength={2000} />
      </Field>
      <div><Button type="submit" disabled={pending} data-testid="client-project-save">{pending ? t("Saving…") : t(id ? "Save" : "Create the project")}</Button></div>
    </form>
  );
}

export function NewClientProject() {
  const t = useT();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [open]);
  return (
    <>
      <Button onClick={() => setOpen(true)} data-testid="new-client-project">{t("New client project")}</Button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-3 sm:p-6" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label={t("New client project")} onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[720px] max-h-[92vh] overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] p-5 sm:p-6 shadow-[var(--shadow-lg)]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[18px] font-semibold">{t("New client project")}</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label={t("Close")} className="h-9 w-9 grid place-items-center rounded-full hover:bg-[var(--bg-3)]">×</button>
            </div>
            <DetailsForm onDone={(id) => { setOpen(false); router.push(`/admin/client-projects/${id}`); }} />
          </div>
        </div>
      )}
    </>
  );
}
