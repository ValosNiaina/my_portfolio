import { requireAdminPage } from "@/lib/auth";
import { getSetting } from "@/lib/data";
import { PageHead } from "@/components/admin/ui";
import { StatsForm, ToolkitForm } from "./ContentForms";

export default async function ContentPage() {
  await requireAdminPage();
  const [stats, toolkit] = await Promise.all([getSetting("stats"), getSetting("toolkit")]);
  return (
    <>
      <PageHead title="Numbers & toolkit" sub="“By the numbers” and “My toolkit” sections." />
      <div className="grid gap-6">
        <StatsForm initial={stats} />
        <ToolkitForm initial={toolkit} />
      </div>
    </>
  );
}
