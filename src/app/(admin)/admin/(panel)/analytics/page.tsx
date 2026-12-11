import { requireAdminPage } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import { AnalyticsView } from "./AnalyticsView";
import { adminT } from "@/lib/admin/i18n-server";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  await requireAdminPage();
  const t = await adminT();
  const live = process.env.VERCEL_ENV === "production" || process.env.ANALYTICS_ENABLED === "1";
  return (
    <>
      <PageHead title="Website Analytics" sub="Real visits to the public site, recorded in your own database. No cookies, no personal data." />
      {!live && (
        <p className="mb-6 rounded-lg border border-[var(--line)] px-4 py-3 text-[13px] text-[var(--muted)]">
          {t("Tracking records visits on the production site only (this deployment is not production).")}
        </p>
      )}
      <AnalyticsView />
    </>
  );
}
