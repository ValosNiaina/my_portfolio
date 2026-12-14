"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  activateSubscription, cancelSubscription, deleteSubscription, pauseSubscription, recordPeriodPayment, resumeSubscription, setRequestsUsed, updateSubscription,
} from "@/lib/admin/subscription-actions";
import { formatMinor, toInput } from "@/lib/quote-core";
import { Badge, Button, Card, Field, Input, Select, Textarea, useAction, useConfirm, useDateLocale, useLang, useT } from "@/components/admin/ui";

type Sub = {
  id: number; clientName: string; clientEmail: string; company: string; message: string; note: string; status: string; currency: string;
  amount: number | null; market: string; locale: string; requestsPerMonth: number | null;
  fx: { baseCurrency: string; rate: number; rateDate: string; baseAmount?: number | null } | null; startedOn: string | null; createdAt: string;
};
type PaymentMethod = string;
type Period = { id: number; startsOn: string; endsOn: string; amount: number | null; currency: string; requestsUsed: number; paymentId: number | null };

export function SubscriptionDetail({ sub, periods, today, methods }: { sub: Sub; periods: Period[]; today: string; methods: Record<string, string> }) {
  const t = useT();
  const lang = useLang();
  const dl = useDateLocale();
  const router = useRouter();
  const confirm = useConfirm();
  const { run, pending, fields } = useAction();
  const [v, setV] = useState({ clientName: sub.clientName, clientEmail: sub.clientEmail, company: sub.company, note: sub.note, amount: sub.amount == null ? "" : toInput(sub.amount, sub.currency) });
  const [start, setStart] = useState({ startOn: today, amount: sub.amount == null ? "" : toInput(sub.amount, sub.currency) });
  const [resumeOn, setResumeOn] = useState(today);
  const [paying, setPaying] = useState<number | null>(null);
  const [pay, setPay] = useState({ paidOn: today, method: "bank_transfer" as PaymentMethod, note: "" });
  const money = (a: number | null, c: string) => (a == null ? t("On quote") : formatMinor(a, c, lang));
  const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(dl, { day: "numeric", month: "short", year: "numeric" });
  const unit = sub.currency === "MGA" ? "Ar" : sub.currency;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)] items-start">
      <div className="grid gap-6 min-w-0">
        <Card title={t("Months")}>
          {periods.length === 0 ? (
            <p className="text-[14px] text-[var(--muted)]">{sub.status === "requested" ? t("No month yet: activate the subscription once you have agreed the start date with the client.") : t("No month yet.")}</p>
          ) : (
            <div className="grid gap-3" data-testid="sub-periods">
              {periods.map((p) => {
                const due = !p.paymentId && p.startsOn <= today;
                return (
                  <div key={p.id} className="rounded-xl border border-[var(--line)] p-3.5 grid gap-3" data-period={p.startsOn}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-medium tabular-nums">{day(p.startsOn)} → {day(p.endsOn)}</p>
                        <p className="text-[13px] text-[var(--muted)] tabular-nums">{money(p.amount, p.currency)}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {p.paymentId ? <Badge tone="ok">{t("Paid")}</Badge> : due ? <Badge tone="warn">{t("Unpaid")}</Badge> : <Badge>{t("Upcoming")}</Badge>}
                        {p.paymentId ? <Link href="/admin/revenue" className="text-[13px] underline underline-offset-4">{t("See in Revenue")}</Link>
                          : <Button variant="ghost" className="!h-8" data-testid="period-pay" onClick={() => { setPaying(paying === p.id ? null : p.id); setPay({ paidOn: today, method: "bank_transfer", note: "" }); }}>{t("Record payment")}</Button>}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[14px]">
                      <span className="text-[var(--muted)]">{t("Requests used")}</span>
                      <Button variant="ghost" className="!h-8 !w-8 !px-0" aria-label={t("One less")} disabled={pending || p.requestsUsed <= 0} onClick={() => run(() => setRequestsUsed({ periodId: p.id, used: p.requestsUsed - 1 }), "")}>−</Button>
                      <span className="tabular-nums min-w-[3ch] text-center" data-testid="period-used">{p.requestsUsed}{sub.requestsPerMonth ? ` / ${sub.requestsPerMonth}` : ""}</span>
                      <Button variant="ghost" className="!h-8 !w-8 !px-0" aria-label={t("One more")} disabled={pending} data-testid="period-used-plus" onClick={() => run(() => setRequestsUsed({ periodId: p.id, used: p.requestsUsed + 1 }), "")}>+</Button>
                      {sub.requestsPerMonth != null && p.requestsUsed > sub.requestsPerMonth && <Badge tone="warn">{t("Over the limit")}</Badge>}
                    </div>
                    {paying === p.id && (
                      <form className="grid gap-3 sm:grid-cols-3 border-t border-[var(--line)] pt-3" data-testid="pay-form"
                        onSubmit={(e) => { e.preventDefault(); run(() => recordPeriodPayment({ periodId: p.id, ...pay, method: pay.method as "bank_transfer" }), "Payment recorded.", (r) => r.ok && setPaying(null)); }}>
                        <Field label="Paid on"><Input type="date" value={pay.paidOn} max={today} onChange={(e) => setPay({ ...pay, paidOn: e.target.value })} required /></Field>
                        <Field label="Method"><Select value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value as PaymentMethod })}>{Object.entries(methods).map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}</Select></Field>
                        <Field label="Note (optional)"><Input value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} /></Field>
                        <div className="sm:col-span-3 flex gap-2"><Button type="submit" disabled={pending} data-testid="pay-save">{t("Save payment")}</Button><Button type="button" variant="ghost" onClick={() => setPaying(null)}>{t("Cancel")}</Button></div>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card title={t("Details")}>
          <form className="grid gap-4" data-testid="sub-edit" onSubmit={(e) => { e.preventDefault(); run(() => updateSubscription({ id: sub.id, ...v })); }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Client's name" error={fields.clientName}><Input value={v.clientName} onChange={(e) => setV({ ...v, clientName: e.target.value })} required /></Field>
              <Field label="Client's email" error={fields.clientEmail}><Input type="email" value={v.clientEmail} onChange={(e) => setV({ ...v, clientEmail: e.target.value })} required /></Field>
              <Field label="Company (optional)"><Input value={v.company} onChange={(e) => setV({ ...v, company: e.target.value })} /></Field>
              <Field label={t("Price per month ({c})", { c: unit })} hint="Applies to the months to come; months already created keep their amount.">
                <Input inputMode="decimal" value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} data-testid="sub-amount" />
              </Field>
            </div>
            <Field label="Private note"><Textarea rows={3} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} /></Field>
            <div><Button type="submit" disabled={pending} data-testid="sub-save">{t("Save")}</Button></div>
          </form>
        </Card>
      </div>

      <div className="grid gap-6 min-w-0">
        <Card title={t("Status")}>
          <div className="grid gap-4 text-[14px]" data-testid="sub-status">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
              <dt className="text-[var(--muted)]">{t("Requested on")}</dt><dd>{new Date(sub.createdAt).toLocaleDateString(dl, { day: "numeric", month: "short", year: "numeric" })}</dd>
              {sub.startedOn && <><dt className="text-[var(--muted)]">{t("Started on")}</dt><dd>{day(sub.startedOn)}</dd></>}
              <dt className="text-[var(--muted)]">{t("Price list")}</dt><dd>{sub.market === "mg" ? t("Madagascar (Ariary)") : t("International")}</dd>
              <dt className="text-[var(--muted)]">{t("Per month")}</dt><dd className="tabular-nums">{money(sub.amount, sub.currency)}</dd>
              {sub.fx && <><dt className="text-[var(--muted)]">{t("Exchange rate")}</dt><dd className="tabular-nums" data-testid="sub-fx">1 {sub.fx.baseCurrency} = {sub.fx.rate} {sub.currency} · {sub.fx.rateDate}{sub.fx.baseAmount != null ? ` · ${formatMinor(sub.fx.baseAmount, sub.fx.baseCurrency, lang)}` : ""}</dd></>}
              <dt className="text-[var(--muted)]">{t("Client's language")}</dt><dd>{sub.locale === "fr" ? t("French") : t("English")}</dd>
            </dl>
            {sub.message && <div><p className="text-[var(--muted)] mb-1">{t("Message from the client")}</p><p className="whitespace-pre-line break-words">{sub.message}</p></div>}

            {sub.status === "requested" && (
              <form className="grid gap-3 border-t border-[var(--line)] pt-4" data-testid="sub-activate"
                onSubmit={(e) => { e.preventDefault(); run(() => activateSubscription({ id: sub.id, ...start }), "Subscription activated."); }}>
                <p className="text-[var(--muted)]">{t("Agree the start date and the price with the client, then activate. The first month starts on that date.")}</p>
                <Field label="First day"><Input type="date" value={start.startOn} onChange={(e) => setStart({ ...start, startOn: e.target.value })} required /></Field>
                <Field label={t("Price per month ({c})", { c: unit })}><Input inputMode="decimal" value={start.amount} onChange={(e) => setStart({ ...start, amount: e.target.value })} data-testid="activate-amount" /></Field>
                <div><Button type="submit" disabled={pending} data-testid="activate">{t("Activate")}</Button></div>
              </form>
            )}
            {sub.status === "active" && (
              <div className="flex flex-wrap gap-2 border-t border-[var(--line)] pt-4">
                <Button variant="ghost" disabled={pending} data-testid="sub-pause" onClick={async () => { if (await confirm("Pause this subscription? No new month is created until you resume it.", "Pause")) run(() => pauseSubscription({ id: sub.id }), "Subscription paused."); }}>{t("Pause")}</Button>
              </div>
            )}
            {sub.status === "paused" && (
              <form className="grid gap-3 border-t border-[var(--line)] pt-4" data-testid="sub-resume" onSubmit={(e) => { e.preventDefault(); run(() => resumeSubscription({ id: sub.id, on: resumeOn }), "Subscription resumed."); }}>
                <Field label="Resume on" hint="A new month starts on this date."><Input type="date" value={resumeOn} onChange={(e) => setResumeOn(e.target.value)} required /></Field>
                <div><Button type="submit" disabled={pending} data-testid="resume">{t("Resume")}</Button></div>
              </form>
            )}
            <div className="flex flex-wrap gap-2 border-t border-[var(--line)] pt-4">
              {sub.status !== "cancelled" && (
                <Button variant="ghost" disabled={pending} data-testid="sub-cancel" onClick={async () => { if (await confirm("End this subscription? Paid months stay in Revenue.", "End subscription")) run(() => cancelSubscription({ id: sub.id }), "Subscription ended."); }}>{t("End subscription")}</Button>
              )}
              <Button variant="danger" disabled={pending} data-testid="sub-delete" onClick={async () => {
                if (await confirm("Delete this subscription? This can't be undone."))
                  run(() => deleteSubscription({ id: sub.id }), "Subscription deleted.", (r) => r.ok && router.push("/admin/subscriptions"));
              }}>{t("Delete")}</Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
