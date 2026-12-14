"use client";
import Link from "next/link";
import { Badge, Card, Empty, useDateLocale, useT } from "@/components/admin/ui";

export type LogRow = { id: number; at: string; to: string; subject: string; template: string; kind: string; status: string; error: string | null; orderId: number | null };
const KIND: Record<string, string> = { reply: "Reply", test: "Test", auto: "Automatic", quote: "Quote", booking: "Call booking", review: "Client review", subscription: "Subscription" };
const STATUS: Record<string, [string, "ok" | "danger" | "warn"]> = { sent: ["Sent", "ok"], failed: ["Failed", "danger"], not_configured: ["Not configured", "warn"] };

export function EmailLogTable({ rows, title = "Emails sent" }: { rows: LogRow[]; title?: string }) {
  const t = useT();
  const loc = useDateLocale();
  return (
    <Card title={title} className="mt-6">
      {rows.length === 0 ? <Empty text="No email sent yet." /> : (
        <div className="overflow-x-auto -mx-2">
          <table className="w-full text-[14px] min-w-[560px]" data-testid="email-log">
            <thead><tr className="text-left text-[12px] text-[var(--muted)]">
              <th className="px-2 py-2 font-medium">{t("Date")}</th><th className="px-2 py-2 font-medium">{t("To")}</th>
              <th className="px-2 py-2 font-medium">{t("Subject")}</th><th className="px-2 py-2 font-medium">{t("Type")}</th><th className="px-2 py-2 font-medium">{t("Status")}</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-[var(--line)] align-top">
                  <td className="px-2 py-2 whitespace-nowrap tabular-nums text-[var(--muted)]">{new Date(r.at).toLocaleString(loc, { timeZone: "Indian/Antananarivo", dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="px-2 py-2 break-all">{r.orderId ? <Link className="underline underline-offset-4" href={`/admin/orders/${r.orderId}`}>{r.to}</Link> : r.to}</td>
                  <td className="px-2 py-2">{r.subject}{r.template && <span className="block text-[12px] text-[var(--muted)]">{t(r.template)}</span>}</td>
                  <td className="px-2 py-2">{t(KIND[r.kind] ?? r.kind)}</td>
                  <td className="px-2 py-2"><Badge tone={STATUS[r.status]?.[1] ?? "warn"}>{STATUS[r.status]?.[0] ?? r.status}</Badge>{r.error && <span className="block text-[12px] text-[var(--danger-text)]">{r.error}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
