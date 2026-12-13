import { count, eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { Shell } from "@/components/admin/Shell";
import { notificationSummary } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage();
  const [[{ n }], notes] = await Promise.all([
    db().select({ n: count() }).from(s.orders).where(eq(s.orders.status, "new")),
    notificationSummary(),
  ]);
  return <Shell email={admin.email} newOrders={n} notifications={notes}>{children}</Shell>;
}
