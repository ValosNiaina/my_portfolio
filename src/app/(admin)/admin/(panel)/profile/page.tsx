import { requireAdminPage } from "@/lib/auth";
import { getSetting } from "@/lib/data";
import { PageHead } from "@/components/admin/ui";
import { ProfileForm } from "./ProfileForm";

export default async function ProfilePage() {
  await requireAdminPage();
  return (
    <>
      <PageHead title="Profile" sub="Name, biography and photo shown on the website." />
      <ProfileForm initial={await getSetting("profile")} />
    </>
  );
}
