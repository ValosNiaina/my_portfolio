import { requireAdminPage } from "@/lib/auth";
import { getSetting } from "@/lib/data";
import { PageHead } from "@/components/admin/ui";
import { AvailabilityForm } from "./AvailabilityForm";

export default async function AvailabilityPage() {
  await requireAdminPage();
  return (
    <>
      <PageHead title="Availability" sub="Shown in the “Currently available” section." />
      <AvailabilityForm initial={await getSetting("availability")} />
    </>
  );
}
