import Link from "next/link";
import { desc } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { Badge, Card, Empty, PageHead } from "@/components/admin/ui";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { dateLocale, makeT } from "@/lib/admin/i18n";
import { BackupControls } from "./BackupControls";

const KIND_LABEL: Record<string, string> = { auto: "Automatic", manual: "Manual", before_restore: "Before a restore", uploaded: "Imported file" };
const size = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

export default async function BackupsPage() {
  await requireAdminPage();
  const lang = await getAdminLang();
  const t = makeT(lang);
  const loc = dateLocale(lang);
  const list = await db().select({
    id: s.backups.id, createdAt: s.backups.createdAt, kind: s.backups.kind, status: s.backups.status, sizeBytes: s.backups.sizeBytes,
    counts: s.backups.counts, error: s.backups.error, createdBy: s.backups.createdBy,
  }).from(s.backups).orderBy(desc(s.backups.createdAt), desc(s.backups.id)).limit(60);
  const lastAuto = list.find((b) => b.kind === "auto" && b.status === "ok");
  const cron = (process.env.CRON_SECRET ?? "").length >= 16;
  const fmt = (d: Date) => d.toLocaleString(loc, { timeZone: "Indian/Antananarivo", dateStyle: "medium", timeStyle: "short" });
  return (
    <>
      <PageHead title="Backups" sub="Copies of all your content: projects, services and prices, promotions, brands, testimonials, FAQ, profile and settings, orders and messages. The 30 most recent are kept." />
      <div className="mb-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Back up now">
          <BackupControls />
        </Card>
        <Card title="Automatic backups">
          <div className="grid gap-2 text-[14px]" data-testid="backup-auto">
            <p>{t("One backup is made automatically every day.")}</p>
            <p className="text-[var(--muted)]">{lastAuto ? t("Last automatic backup: {d}", { d: fmt(lastAuto.createdAt) }) : t("No automatic backup yet.")}</p>
            {!cron && <p className="text-[13px] text-[var(--muted)]">{t("Without CRON_SECRET in Vercel, the daily backup is made when you open the dashboard (at most once a day). Add CRON_SECRET to make it run every night even when you don't sign in.")}</p>}
          </div>
        </Card>
      </div>
      <p className="mb-4 text-[13px] text-[var(--muted)]">{t("Not included: your password and sessions, the activity log and the raw visitor statistics. Deleted images are kept 30 days so a restore finds them again.")}</p>
      {list.length === 0 ? <Empty text="No backup yet. Make the first one with “Back up now”." /> : (
        <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] shadow-[var(--shadow)]" data-testid="backup-list">
          {list.map((b) => {
            const total = Object.values(b.counts ?? {}).reduce((a, n) => a + n, 0);
            return (
              <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4" data-testid="backup-row" data-kind={b.kind} data-status={b.status}>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{fmt(b.createdAt)}</span>
                    <Badge tone={b.kind === "auto" ? "muted" : b.kind === "before_restore" ? "warn" : "info"}>{t(KIND_LABEL[b.kind] ?? b.kind)}</Badge>
                    {b.status === "failed" && <Badge tone="danger">Failed</Badge>}
                  </p>
                  <p className="mt-0.5 text-[13px] text-[var(--muted)]">
                    {b.status === "ok"
                      ? <>{size(b.sizeBytes)} · {t("{n} items", { n: total })} · {t("{p} projects, {o} orders", { p: b.counts.projects ?? 0, o: b.counts.orders ?? 0 })}{b.createdBy && b.createdBy !== "automatic" ? ` · ${b.createdBy}` : ""}</>
                      : <span className="text-[var(--danger-text)]">{b.error}</span>}
                  </p>
                </div>
                {b.status === "ok" && (
                  <div className="flex gap-2">
                    <a href={`/api/admin/backups/${b.id}`} className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-[13px] hover:border-[var(--accent)]" data-testid="backup-download">{t("Download")}</a>
                    <Link href={`/admin/backups/${b.id}`} className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-[13px] hover:border-[var(--accent)]" data-testid="backup-open">{t("Preview & restore")}</Link>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
