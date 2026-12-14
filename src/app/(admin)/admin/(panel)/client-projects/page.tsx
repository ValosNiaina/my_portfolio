import Link from "next/link";
import { requireAdminPage } from "@/lib/auth";
import { listProjects } from "@/lib/review";
import { getAdminLang } from "@/lib/admin/i18n-server";
import { dateLocale, makeT } from "@/lib/admin/i18n";
import { Badge, Card, Empty, PageHead } from "@/components/admin/ui";
import { OVERALL } from "./status";
import { NewClientProject } from "./ProjectForms";

export const dynamic = "force-dynamic";

export default async function ClientProjectsPage() {
  await requireAdminPage();
  const lang = await getAdminLang();
  const t = makeT(lang);
  const loc = dateLocale(lang);
  const rows = await listProjects();
  return (
    <>
      <PageHead title="Client projects" sub="Share your work with a client on a private page: they comment, approve or ask for changes, and every decision is recorded. These projects are never shown on the public site." actions={<NewClientProject />} />
      <Card>
        {rows.length === 0 ? <Empty text="No client project yet." /> : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-[14px] min-w-[620px]" data-testid="client-projects">
              <thead><tr className="text-left text-[12px] text-[var(--muted)]">
                <th className="px-2 py-2 font-medium">{t("Project")}</th><th className="px-2 py-2 font-medium">{t("Status")}</th>
                <th className="px-2 py-2 font-medium">{t("Approved")}</th><th className="px-2 py-2 font-medium">{t("Private link")}</th><th className="px-2 py-2 font-medium">{t("Last activity")}</th>
              </tr></thead>
              <tbody>
                {rows.map((p) => {
                  const link = { none: "None", expired: "Expired", active: "Active" }[p.link];
                  return (
                    <tr key={p.id} className="border-t border-[var(--line)]">
                      <td className="px-2 py-2.5">
                        <Link className="font-medium underline underline-offset-4" href={`/admin/client-projects/${p.id}`}>{p.title}</Link>
                        {p.unseen > 0 && <span className="ml-2"><Badge tone="info">{t("{n} new", { n: p.unseen })}</Badge></span>}
                        {p.clientName && <span className="block text-[12px] text-[var(--muted)]">{p.clientName}</span>}
                      </td>
                      <td className="px-2 py-2.5"><Badge tone={OVERALL[p.overall].tone}>{OVERALL[p.overall].label}</Badge></td>
                      <td className="px-2 py-2.5 tabular-nums">{p.approved}/{p.deliverables}</td>
                      <td className="px-2 py-2.5"><Badge tone={link === "Active" ? "ok" : link === "Expired" ? "warn" : "muted"}>{link}</Badge></td>
                      <td className="px-2 py-2.5 tabular-nums whitespace-nowrap">{p.updatedAt.toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric" })}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
