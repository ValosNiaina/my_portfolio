"use client";
import { useState } from "react";
import { savePricingVisibility } from "@/lib/admin/settings-actions";
import { Badge, Card, Field, Select, useAction, useT } from "@/components/admin/ui";

/** Switch that shows or hides all service prices on the public website. */
export function PricingVisibility({ visible: initial, hiddenLabel: initialLabel }: { visible: boolean; hiddenLabel: "quote" | "contact" }) {
  const [visible, setVisible] = useState(initial);
  const [label, setLabel] = useState(initialLabel);
  const { run, pending } = useAction();
  const t = useT();
  const change = (next: boolean) => {
    setVisible(next);
    run(() => savePricingVisibility({ visible: next, hiddenLabel: label }), next ? "Prices are now visible on the website." : "Prices are now hidden on the website.")
      .then((r) => { if (!r.ok) setVisible(!next); });
  };
  const changeLabel = (next: "quote" | "contact") => {
    const prev = label;
    setLabel(next);
    run(() => savePricingVisibility({ visible, hiddenLabel: next }), "Saved.").then((r) => { if (!r.ok) setLabel(prev); });
  };
  return (
    <Card className="mb-6">
      <div className="flex flex-wrap items-center gap-4 justify-between">
        <div className="flex items-center gap-4">
          <button type="button" role="switch" aria-checked={visible} aria-label={t("Show prices on the website")} disabled={pending} onClick={() => change(!visible)}
            data-testid="pricing-switch"
            className={`relative h-7 w-[52px] shrink-0 rounded-full transition-colors disabled:opacity-60 ${visible ? "bg-[var(--accent-strong)]" : "bg-[var(--line)]"}`}>
            <span className={`absolute left-0 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${visible ? "translate-x-[26px]" : "translate-x-0.5"}`} />
          </button>
          <div>
            <p className="font-semibold">{t("Show prices on the website")}</p>
            <p className="text-[13px] text-[var(--muted)]">
              {visible
                ? t("Visitors see the prices below.")
                : t(label === "contact" ? "Visitors see “Contact for pricing” instead of prices. Your prices stay saved here." : "Visitors see “Request a quote” instead of prices. Your prices stay saved here.")}
            </p>
          </div>
        </div>
        <Field label="Text shown when prices are hidden" className="min-w-[220px]">
          <Select value={label} disabled={pending} data-testid="pricing-label" onChange={(e) => changeLabel(e.target.value as "quote" | "contact")}>
            <option value="quote">{t("Request a quote")}</option>
            <option value="contact">{t("Contact for pricing")}</option>
          </Select>
        </Field>
        <span data-testid="pricing-status"><Badge tone={visible ? "ok" : "warn"}>{visible ? "Prices visible" : "Prices hidden"}</Badge></span>
      </div>
    </Card>
  );
}
