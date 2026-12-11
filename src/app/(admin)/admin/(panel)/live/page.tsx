import { requireAdminPage } from "@/lib/auth";
import { PageHead } from "@/components/admin/ui";
import { LiveView } from "./LiveView";
import { adminT } from "@/lib/admin/i18n-server";

export const dynamic = "force-dynamic";

export default async function LivePage() {
  await requireAdminPage();
  const t = await adminT();
  const live = process.env.VERCEL_ENV === "production" || process.env.ANALYTICS_ENABLED === "1";
  return (
    <>
      <PageHead title="Live visitors" sub="People with the site open right now. Anonymous: no names, no IP addresses." />
      {!live && <p className="mb-6 rounded-lg border border-[var(--line)] px-4 py-3 text-[13px] text-[var(--muted)]">{t("Real-time data is unavailable here: visits are recorded on the production site only.")}</p>}
      <LiveView />
    </>
  );
}
