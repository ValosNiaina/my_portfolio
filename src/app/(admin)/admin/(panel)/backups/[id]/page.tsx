import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { Card, PageHead } from "@/components/admin/ui";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { dateLocale, makeT } from "@/lib/admin/i18n";
import { BACKUP_TABLES, loadBackup, restorePreview } from "@/lib/backup";
import { RestoreForm } from "./RestoreForm";

const TABLE_LABEL: Record<(typeof BACKUP_TABLES)[number], string> = {
  settings: "Profile & settings", service_categories: "Service categories", service_subcategories: "Service subcategories", services: "Services",
  project_categories: "Portfolio categories", projects: "Projects", project_images: "Project images", testimonials: "Testimonials", brands: "Trusted brands", faqs: "FAQ", email_templates: "Email templates", email_log: "Emails sent", quotes: "Quotes", quote_lines: "Quote lines", payments: "Payments", appointments: "Call bookings", reminders: "Reminders", media: "Media library", promotions: "Promotions", client_projects: "Client projects", deliverables: "Deliverables", deliverable_versions: "Deliverable versions", client_comments: "Client comments", approvals: "Approvals", plans: "Subscription plans", subscriptions: "Subscriptions", subscription_periods: "Subscription months",
  orders: "Orders & messages", notifications: "Notifications", reactions: "Reactions",
};

export default async function BackupPreview({ params }: PageProps<"/admin/backups/[id]">) {
  await requireAdminPage();
  const lang = await getAdminLang();
  const t = makeT(lang);
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  let b;
  try { b = await loadBackup(id); } catch (e) {
    return <><PageHead title="Restore a backup" /><p className="text-[var(--danger-text)]">{t(e instanceof Error ? e.message : "This backup can't be read.")}</p></>;
  }
  if (!b) notFound();
  const preview = await restorePreview(b.file);
  const madeAt = new Date(b.file.createdAt).toLocaleString(dateLocale(lang), { timeZone: "Indian/Antananarivo", dateStyle: "long", timeStyle: "short" });
  const changed = preview.filter((p) => p.now !== p.backup || p.added.length || p.removed.length);
  return (
    <>
      <PageHead title="Restore a backup" sub={t("Backup of {d}. Check what will change before restoring.", { d: madeAt })}
        actions={<Link href="/admin/backups" className="text-[14px] font-medium text-[var(--accent-text)] hover:underline">← {t("All backups")}</Link>} />
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card title="What will change">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-[14px]" data-testid="restore-preview">
              <thead className="text-left text-[var(--muted)]"><tr><th className="py-2 pr-3 font-medium">{t("Content")}</th><th className="py-2 pr-3 font-medium">{t("Now")}</th><th className="py-2 font-medium">{t("After restore")}</th></tr></thead>
              <tbody>
                {preview.map((p) => (
                  <tr key={p.table} className="border-t border-[var(--line)] align-top" data-table={p.table}>
                    <td className="py-2 pr-3">
                      {t(TABLE_LABEL[p.table])}
                      {p.removed.length > 0 && <span className="block text-[12.5px] text-[var(--danger-text)]">{t("Removed: {list}", { list: p.removed.join(", ") })}</span>}
                      {p.added.length > 0 && <span className="block text-[12.5px] text-[var(--accent-text)]">{t("Back: {list}", { list: p.added.join(", ") })}</span>}
                    </td>
                    <td className="py-2 pr-3">{p.now}</td>
                    <td className={`py-2 ${p.now !== p.backup ? "font-semibold" : ""}`}>{p.backup}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {changed.length === 0 && <p className="mt-3 text-[14px] text-[var(--muted)]">{t("Same number of items as now. Texts, prices or settings may still differ.")}</p>}
        </Card>
        <Card title="Restore">
          <RestoreForm id={id} />
        </Card>
      </div>
    </>
  );
}
