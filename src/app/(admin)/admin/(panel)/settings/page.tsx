import { requireAdminPage } from "@/lib/auth";
import { getSetting } from "@/lib/data";
import { PageHead } from "@/components/admin/ui";
import { EmailForm, NotificationsForm, PasswordForm, SiteForm, SocialsForm } from "./SettingsForms";

export default async function SettingsPage() {
  const admin = await requireAdminPage();
  const [socials, site, notifications] = await Promise.all([getSetting("socials"), getSetting("site"), getSetting("notifications")]);
  const emailConfigured = Boolean(process.env.RESEND_API_KEY);
  return (
    <>
      <PageHead title="Settings" sub="Contact links, general information and your account." />
      <div className="grid gap-6 lg:grid-cols-2">
        <SocialsForm initial={socials} />
        <SiteForm initial={site} emailConfigured={emailConfigured} />
        <NotificationsForm initial={notifications} emailConfigured={emailConfigured} />
        <EmailForm email={admin.email} />
        <PasswordForm />
      </div>
    </>
  );
}
