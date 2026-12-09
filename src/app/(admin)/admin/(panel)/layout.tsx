import { count, eq } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { Shell } from "@/components/admin/Shell";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage();
  const [{ n }] = await db().select({ n: count() }).from(s.orders).where(eq(s.orders.status, "new"));
  return <Shell email={admin.email} newOrders={n}>{children}</Shell>;
}
