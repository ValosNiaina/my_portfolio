import Link from "next/link";
import { and, count, desc, eq, gte, lt } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, hasDb, schema as s } from "@/db";
import { Empty, Input, PageHead, Select } from "@/components/admin/ui";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { dateLocale, makeT } from "@/lib/admin/i18n";
import { ACTIONS, ALERT_ACTIONS, FIELDS, MODULES } from "@/components/admin/audit-labels";

const PER_PAGE = 50;
const TZ = "Indian/Antananarivo";
const day = /^\d{4}-\d{2}-\d{2}$/;
/** Start of a day in Antananarivo time (UTC+3, no daylight saving). */
const startOf = (d: string) => new Date(`${d}T00:00:00+03:00`);

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requireAdminPage();
  const lang = await getAdminLang();
  const t = makeT(lang);
  const loc = dateLocale(lang);
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const from = day.test(str("from")) ? str("from") : "";
  const to = day.test(str("to")) ? str("to") : "";
  const mod = MODULES[str("module")] ? str("module") : "";
  const act = ACTIONS[str("action")] ? str("action") : "";
  const page = Math.max(1, Math.min(1000, Number(str("page")) || 1));

  const where = and(
    from ? gte(s.auditLog.ts, startOf(from)) : undefined,
    to ? lt(s.auditLog.ts, new Date(startOf(to).getTime() + 86400_000)) : undefined,
    mod ? eq(s.auditLog.module, mod) : undefined,
    act ? eq(s.auditLog.action, act) : undefined,
  );
  const [rows, [{ n }]] = hasDb()
    ? await Promise.all([
      db().select().from(s.auditLog).where(where).orderBy(desc(s.auditLog.ts), desc(s.auditLog.id)).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
      db().select({ n: count() }).from(s.auditLog).where(where),
    ])
    : [[], [{ n: 0 }]];
  const pages = Math.max(1, Math.ceil(n / PER_PAGE));
  const filtered = Boolean(from || to || mod || act);
  const link = (p: number) => {
    const q = new URLSearchParams();
    if (from) q.set("from", from); if (to) q.set("to", to); if (mod) q.set("module", mod); if (act) q.set("action", act);
    if (p > 1) q.set("page", String(p));
    return `/admin/audit${q.size ? `?${q}` : ""}`;
  };
  const val = (v: unknown) => (v == null || v === "" ? "—" : typeof v === "boolean" ? t(v ? "Yes" : "No") : String(v));

  return (
    <>
      <PageHead title="Activity log" sub="Who changed what in the dashboard, and when. Sign-ins and failed attempts are included. Kept for 12 months; it can't be edited or deleted from here." />
      <form method="get" action="/admin/audit" className="mb-6 grid gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.3fr_1.3fr_auto] lg:items-end" data-testid="audit-filters">
        <label className="grid gap-1.5 text-[13px] text-[var(--muted)]">{t("From")}<Input type="date" name="from" defaultValue={from} /></label>
        <label className="grid gap-1.5 text-[13px] text-[var(--muted)]">{t("To")}<Input type="date" name="to" defaultValue={to} /></label>
        <label className="grid gap-1.5 text-[13px] text-[var(--muted)]">{t("Module")}
          <Select name="module" defaultValue={mod}>
            <option value="">{t("All modules")}</option>
            {Object.entries(MODULES).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
          </Select>
        </label>
        <label className="grid gap-1.5 text-[13px] text-[var(--muted)]">{t("Action")}
          <Select name="action" defaultValue={act}>
            <option value="">{t("All actions")}</option>
            {Object.entries(ACTIONS).filter(([k]) => !k.startsWith("reorder_")).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
          </Select>
        </label>
        <div className="flex gap-2">
          <button className="h-[42px] rounded-lg bg-[var(--accent-strong)] px-4 text-[14px] font-medium text-[var(--on-accent)]">{t("Filter")}</button>
          {filtered && <Link href="/admin/audit" className="grid h-[42px] place-items-center rounded-lg px-3 text-[14px] text-[var(--muted)] hover:text-[var(--ink)]">{t("Clear")}</Link>}
        </div>
      </form>

      <p className="mb-3 text-[14px] text-[var(--muted)]">{t("{n} entries", { n })}</p>
      {rows.length === 0 ? (
        <Empty text={filtered ? "No entry matches these filters." : "Nothing recorded yet. Changes made in the dashboard will appear here."} />
      ) : (
        <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] shadow-[var(--shadow)]" data-testid="audit-list">
          {rows.map((r) => {
            const alert = ALERT_ACTIONS.has(r.action);
            const when = r.ts.toLocaleString(loc, { timeZone: TZ, dateStyle: "medium", timeStyle: "short" });
            return (
              <li key={r.id} className="p-4" data-testid="audit-row" data-action={r.action} data-module={r.module}>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className={`font-medium ${alert ? "text-[var(--danger-text)]" : ""}`}>{t(ACTIONS[r.action] ?? r.action)}</span>
                  <span className="rounded-full bg-[var(--bg-3)] px-2.5 py-0.5 text-[12px] text-[var(--muted)]">{t(MODULES[r.module] ?? r.module)}</span>
                  {r.target && <span className="min-w-0 break-words text-[14px]">{r.target}</span>}
                  <span className="ml-auto whitespace-nowrap text-[13px] text-[var(--muted)]">{when}</span>
                </div>
                <p className="mt-1 text-[13px] text-[var(--muted)]">
                  {r.actor || t("Unknown visitor")}{r.ipHash && <> · {t("network")} <code className="text-[12px]">{r.ipHash.slice(0, 8)}</code></>}
                </p>
                {r.changes && r.changes.length > 0 && (
                  <details className="mt-2 group">
                    <summary className="cursor-pointer text-[13px] font-medium text-[var(--accent-text)]">{t("{n} change(s): before / after", { n: r.changes.length })}</summary>
                    <div className="mt-2 overflow-x-auto">
                      <table className="w-full min-w-[420px] text-[13px]">
                        <thead className="text-left text-[var(--muted)]"><tr><th className="py-1 pr-3 font-medium">{t("Field")}</th><th className="py-1 pr-3 font-medium">{t("Before")}</th><th className="py-1 font-medium">{t("After")}</th></tr></thead>
                        <tbody>
                          {r.changes.map((c, i) => (
                            <tr key={i} className="border-t border-[var(--line)] align-top">
                              <td className="py-1.5 pr-3 whitespace-nowrap">{t(FIELDS[c.field] ?? c.field)}</td>
                              <td className="py-1.5 pr-3 break-all text-[var(--muted)] line-through decoration-[var(--line)]">{val(c.from)}</td>
                              <td className="py-1.5 break-all">{val(c.to)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {pages > 1 && (
        <nav className="mt-5 flex items-center justify-between text-[14px]" aria-label={t("Pages")}>
          {page > 1 ? <Link href={link(page - 1)} className="font-medium text-[var(--accent-text)]">← {t("Newer")}</Link> : <span />}
          <span className="text-[var(--muted)]">{t("Page {p} of {n}", { p: page, n: pages })}</span>
          {page < pages ? <Link href={link(page + 1)} className="font-medium text-[var(--accent-text)]" data-testid="audit-older">{t("Older")} →</Link> : <span />}
        </nav>
      )}
    </>
  );
}
