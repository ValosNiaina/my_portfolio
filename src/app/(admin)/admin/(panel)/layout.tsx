import { count, eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { Shell } from "@/components/admin/Shell";
import { notificationSummary } from "@/lib/notifications";
import { after } from "next/server";
import { dailyJob } from "@/lib/backup";
import { dueCount } from "@/lib/reminders";
import { unseenTotal } from "@/lib/review";
import { newRequestsCount } from "@/lib/subscriptions";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage();
  const [[{ n }], notes, due, unseen, subs] = await Promise.all([
    db().select({ n: count() }).from(s.orders).where(eq(s.orders.status, "new")),
    notificationSummary(),
    dueCount(),
    unseenTotal(),
    newRequestsCount(),
  ]);
  // Daily backup also works without Vercel Cron: at most once a day, after the page is sent.
  after(async () => {
    try {
      const r = await dailyJob("automatic");
      if (r.backup) await logActivity({ actor: "automatic", module: "backups", action: r.backup.ok ? "auto_backup" : "backup_failed", target: r.backup.ok ? `${Math.round(r.backup.size / 1024)} KB` : r.backup.error.slice(0, 150) });
    } catch (e) { console.error("[backup] daily job failed", e); }
  });
  return <Shell email={admin.email} newOrders={n} dueReminders={due} clientUnseen={unseen} subRequests={subs} notifications={notes}>{children}</Shell>;
}
