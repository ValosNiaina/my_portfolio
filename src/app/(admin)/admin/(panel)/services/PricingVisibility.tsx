"use client";
import { useState } from "react";
import { savePricingVisibility } from "@/lib/admin/settings-actions";
import { Badge, Card, useAction, useT } from "@/components/admin/ui";

/** Switch that shows or hides all service prices on the public website. */
export function PricingVisibility({ visible: initial }: { visible: boolean }) {
  const [visible, setVisible] = useState(initial);
  const { run, pending } = useAction();
  const t = useT();
  const change = (next: boolean) => {
    setVisible(next);
    run(() => savePricingVisibility({ visible: next }), next ? "Prices are now visible on the website." : "Prices are now hidden on the website.")
      .then((r) => { if (!r.ok) setVisible(!next); });
  };
  return (
    <Card className="mb-6">
      <div className="flex flex-wrap items-center gap-4 justify-between">
        <div className="flex items-center gap-4">
          <button type="button" role="switch" aria-checked={visible} aria-label={t("Show prices on the website")} disabled={pending} onClick={() => change(!visible)}
            data-testid="pricing-switch"
            className={`relative h-7 w-[52px] shrink-0 rounded-full transition-colors disabled:opacity-60 ${visible ? "bg-[var(--accent)]" : "bg-[var(--line)]"}`}>
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${visible ? "translate-x-[26px]" : "translate-x-0.5"}`} />
          </button>
          <div>
            <p className="font-semibold">{t("Show prices on the website")}</p>
            <p className="text-[13px] text-[var(--muted)]">
              {visible
                ? t("Visitors see the prices below.")
                : t("Visitors see “Request a quote” instead of prices. Your prices stay saved here.")}
            </p>
          </div>
        </div>
        <span data-testid="pricing-status"><Badge tone={visible ? "ok" : "warn"}>{visible ? "Prices visible" : "Prices hidden"}</Badge></span>
      </div>
    </Card>
  );
}
