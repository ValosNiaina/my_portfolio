"use client";
import { useState } from "react";
import { refreshFxNow, saveFxSettings } from "@/lib/admin/settings-actions";
import { Badge, Button, Card, Toggle, useAction, useDateLocale, useT } from "@/components/admin/ui";

export type FxView = {
  usdEnabled: boolean; usable: boolean; connection: "ok" | "error" | "never"; rate: number | null; rateDate: string | null;
  provider: string | null; fetchedAt: string | null; lastAttemptAt: string | null; lastError: string | null;
};

/** Pricing & currency: EUR/USD rate used to show USD to visitors in dollar countries. Reads EUR prices only. */
export function ExchangeRate({ fx, siteCurrency, providers, refreshHours, maxAgeDays }: {
  fx: FxView; siteCurrency: string; providers: Record<string, string>; refreshHours: number; maxAgeDays: number;
}) {
  const t = useT();
  const dl = useDateLocale();
  const { run, pending } = useAction();
  const [on, setOn] = useState(fx.usdEnabled);
  const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(dl, { dateStyle: "medium", timeStyle: "short", timeZone: "Indian/Antananarivo" }) : "—");
  const eurSite = siteCurrency === "EUR";
  const status = !eurSite ? { tone: "muted" as const, label: "Not available" }
    : !on ? { tone: "muted" as const, label: "Off" }
    : fx.usable ? { tone: "ok" as const, label: "USD shown" }
    : { tone: "warn" as const, label: "EUR shown (no recent rate)" };
  return (
    <Card title={t("Exchange rate (USD)")} className="mb-6" actions={<Badge tone={status.tone}>{t(status.label)}</Badge>}>
      <div className="grid gap-5" data-testid="fx-card">
        <p className="text-[14px] text-[var(--muted)] max-w-[75ch]">
          {t("Visitors in countries that use the US dollar see your EUR prices converted to USD (EUR price × rate, promotions applied first). Your EUR and Ariary prices are never changed. Without a recent rate, they see EUR.")}
        </p>
        {!eurSite && <p className="text-[14px]">{t("USD conversion needs EUR as the site currency (Settings).")}</p>}
        <Toggle checked={on} label="Show USD prices to visitors in dollar countries" onChange={(next) => {
          setOn(next);
          run(() => saveFxSettings({ usdEnabled: next }), next ? "USD conversion is on." : "USD conversion is off: international visitors see EUR.").then((r) => { if (!r.ok) setOn(!next); });
        }} />
        <dl className="grid gap-x-6 gap-y-2 text-[14px] sm:grid-cols-[auto_1fr]">
          <dt className="text-[var(--muted)]">{t("Current rate")}</dt>
          <dd className="tabular-nums font-medium" data-testid="fx-rate">{fx.rate ? `1 EUR = ${fx.rate} USD` : t("No rate yet")}{fx.rateDate ? <span className="font-normal text-[var(--muted)]"> · {t("published {date}", { date: fx.rateDate })}</span> : null}</dd>
          <dt className="text-[var(--muted)]">{t("Last successful update")}</dt><dd>{when(fx.fetchedAt)}</dd>
          <dt className="text-[var(--muted)]">{t("Provider")}</dt><dd>{fx.provider ? providers[fx.provider] ?? fx.provider : `${providers.frankfurter} · ${t("backup:")} ${providers.ecb}`}</dd>
          <dt className="text-[var(--muted)]">{t("Connection")}</dt>
          <dd data-testid="fx-connection">
            {fx.connection === "ok" ? <Badge tone="ok">{t("Working")}</Badge> : fx.connection === "error" ? <Badge tone="danger">{t("Last attempt failed")}</Badge> : <Badge>{t("Not contacted yet")}</Badge>}
            {fx.lastAttemptAt && <span className="text-[13px] text-[var(--muted)]"> · {t("last attempt {date}", { date: when(fx.lastAttemptAt) })}</span>}
            {fx.connection === "error" && fx.lastError && <span className="block text-[12px] text-[var(--muted)] break-words">{fx.lastError}</span>}
          </dd>
          <dt className="text-[var(--muted)]">{t("Automatic update")}</dt>
          <dd>{t("Every {h} hours (the European Central Bank publishes once per working day). A rate older than {d} days is not used.", { h: refreshHours, d: maxAgeDays })}</dd>
        </dl>
        <div><Button variant="ghost" disabled={pending || !eurSite} data-testid="fx-refresh" onClick={() => run(() => refreshFxNow({}), "Rate updated.")}>{t("Update the rate now")}</Button></div>
      </div>
    </Card>
  );
}
