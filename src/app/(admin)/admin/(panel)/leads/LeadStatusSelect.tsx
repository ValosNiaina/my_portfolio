"use client";
import { setLeadStatus } from "@/lib/admin/analytics-actions";
import { LEAD_STATUSES, leadLabel } from "@/lib/leadStatus";
import { Select, useAction, useT } from "@/components/admin/ui";

export function LeadStatusSelect({ id, status, compact }: { id: number; status: string; compact?: boolean }) {
  const { run, pending } = useAction();
  const t = useT();
  return (
    <Select value={status} disabled={pending} aria-label={t("Lead status")} className={compact ? "!py-1.5 !text-[13px]" : ""}
      onChange={(e) => run(() => setLeadStatus({ id, status: e.target.value }), "Lead status updated.")}>
      {LEAD_STATUSES.map((s) => <option key={s} value={s}>{t(leadLabel(s))}</option>)}
    </Select>
  );
}
