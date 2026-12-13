"use client";
import { useState } from "react";
import { deletePayment, recordPayment } from "@/lib/admin/revenue-actions";
import { formatMinor, toInput } from "@/lib/quote-core";
import { Button, Field, Input, Select, Textarea, useAction, useConfirm, useLang, useT } from "@/components/admin/ui";

type DueQuote = { id: number; number: string; clientName: string; currency: string; due: number };

export function PaymentForm({ quotes, methods, currencies, today, initialQuote }: {
  quotes: DueQuote[]; methods: Record<string, string>; currencies: string[]; today: string; initialQuote: number | null;
}) {
  const t = useT();
  const lang = useLang();
  const start = quotes.find((q) => q.id === initialQuote) ?? null;
  const empty = (q: DueQuote | null) => ({
    quoteId: q?.id ?? null, client: "", label: "", amount: q ? toInput(q.due, q.currency) : "", currency: q?.currency ?? currencies[0],
    paidOn: today, method: "bank_transfer", note: "",
  });
  const [v, setV] = useState(() => empty(start));
  const { run, pending, fields } = useAction();
  const q = quotes.find((x) => x.id === v.quoteId) ?? null;
  return (
    <form className="grid gap-5" data-testid="payment-form" onSubmit={(e) => {
      e.preventDefault();
      run(() => recordPayment({ ...v, method: v.method as "bank_transfer" }), "Payment recorded.", (r) => r.ok && setV(empty(null)));
    }}>
      <Field label="Quote" hint="An accepted quote with an amount still due, or none (any other payment).">
        <Select value={v.quoteId ?? ""} data-testid="payment-quote" onChange={(e) => {
          const nq = quotes.find((x) => x.id === Number(e.target.value)) ?? null;
          setV({ ...v, quoteId: nq?.id ?? null, currency: nq?.currency ?? v.currency, amount: nq ? toInput(nq.due, nq.currency) : "" });
        }}>
          <option value="">{t("No quote")}</option>
          {quotes.map((x) => <option key={x.id} value={x.id}>{x.number} · {x.clientName} · {t("still due")} {formatMinor(x.due, x.currency, lang)}</option>)}
        </Select>
      </Field>
      {!q && (
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Client" error={fields.client}><Input value={v.client} maxLength={160} onChange={(e) => setV({ ...v, client: e.target.value })} data-testid="payment-client" /></Field>
          <Field label="Reference (optional)" hint="What the payment is for."><Input value={v.label} maxLength={200} onChange={(e) => setV({ ...v, label: e.target.value })} /></Field>
        </div>
      )}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Amount" error={fields.amount}>
          <Input inputMode="decimal" value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} data-testid="payment-amount" />
        </Field>
        <Field label="Currency" hint={q ? "The quote's currency." : undefined}>
          <Select value={v.currency} disabled={!!q} onChange={(e) => setV({ ...v, currency: e.target.value })} data-testid="payment-currency">
            {currencies.map((c) => <option key={c} value={c}>{c === "MGA" ? "Ariary (MGA)" : c}</option>)}
          </Select>
        </Field>
        <Field label="Date received" error={fields.paidOn}><Input type="date" max={today} value={v.paidOn} onChange={(e) => setV({ ...v, paidOn: e.target.value })} data-testid="payment-date" /></Field>
        <Field label="Payment method">
          <Select value={v.method} onChange={(e) => setV({ ...v, method: e.target.value })} data-testid="payment-method">
            {Object.entries(methods).map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="Note (optional)" hint="Private. For example: deposit 50 %, transaction number."><Textarea rows={2} maxLength={1000} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} /></Field>
      <div><Button type="submit" disabled={pending} data-testid="payment-save">{pending ? "Saving…" : "Record the payment"}</Button></div>
    </form>
  );
}

export function DeletePaymentButton({ id }: { id: number }) {
  const { run, pending } = useAction();
  const confirm = useConfirm();
  return (
    <Button variant="ghost" className="!h-8 !px-2 text-[var(--danger)]" disabled={pending} data-testid="payment-delete"
      onClick={async () => { if (await confirm("Delete this payment? Totals will be updated.")) run(() => deletePayment({ id }), "Payment deleted."); }}>
      Delete
    </Button>
  );
}
