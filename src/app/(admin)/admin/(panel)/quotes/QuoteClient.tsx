"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { QuoteSettings } from "@/content/defaults";
import { createQuote, saveQuoteSettings } from "@/lib/admin/quote-actions";
import { Bilingual, Button, Card, Field, Input, Textarea, useAction, useT } from "@/components/admin/ui";

/** "New quote" (blank) or "Create a quote" from a request: creates the draft and opens it. */
export function NewQuoteButton({ orderId = null, label = "New quote" }: { orderId?: number | null; label?: string }) {
  const { run, pending } = useAction();
  const router = useRouter();
  return (
    <Button disabled={pending} data-testid="create-quote"
      onClick={() => run(() => createQuote({ orderId }), "Quote created.", (r) => { if (r.ok && r.data) router.push(`/admin/quotes/${r.data}`); })}>
      {label}
    </Button>
  );
}

export function QuoteSettingsForm({ initial }: { initial: QuoteSettings }) {
  const [v, setV] = useState(initial);
  const [open, setOpen] = useState(false);
  const { run, pending, fields } = useAction();
  const t = useT();
  return (
    <Card title="Quote settings" className="mt-6" actions={<Button variant="ghost" className="!h-8" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Hide" : "Show"}</Button>}>
      {!open ? <p className="text-[13px] text-[var(--muted)]">{t("Validity, terms, your business details and payment details printed on every quote.")}</p> : (
        <div className="grid gap-5" data-testid="quote-settings">
          <Field label="Validity (days)" error={fields.validityDays} hint="Default validity of a new quote.">
            <Input type="number" min={1} max={365} value={v.validityDays} onChange={(e) => setV({ ...v, validityDays: Number(e.target.value) || 1 })} className="max-w-[140px]" />
          </Field>
          <Bilingual label="Terms" multiline rows={4} en={v.conditionsEn} fr={v.conditionsFr} hint="Copied into each new quote, where you can still change them. Example: deposit, number of revisions, delivery."
            onEn={(x) => setV({ ...v, conditionsEn: x })} onFr={(x) => setV({ ...v, conditionsFr: x })} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Your business details (optional)" hint="Printed under your name: address, NIF / STAT… Only what you write here.">
              <Textarea rows={4} value={v.issuerDetails} onChange={(e) => setV({ ...v, issuerDetails: e.target.value })} />
            </Field>
            <Field label="Payment details (optional)" hint="Printed at the bottom: Mobile Money, bank transfer… Only what you write here.">
              <Textarea rows={4} value={v.paymentDetails} onChange={(e) => setV({ ...v, paymentDetails: e.target.value })} />
            </Field>
          </div>
          <div><Button disabled={pending} onClick={() => run(() => saveQuoteSettings(v), "Settings saved.")}>{pending ? "Saving…" : "Save"}</Button></div>
        </div>
      )}
    </Card>
  );
}
