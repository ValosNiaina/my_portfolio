import { requireAdminPage } from "@/lib/auth";
import { getSetting } from "@/lib/data";
import { getDict } from "@/i18n/dictionaries";
import { isIndexableDeployment, siteBase } from "@/lib/seo";
import { PageHead } from "@/components/admin/ui";
import { SeoForm } from "./SeoForm";

export default async function SeoPage() {
  await requireAdminPage();
  const [seo, profile, base] = await Promise.all([getSetting("seo"), getSetting("profile"), siteBase()]);
  // what visitors and search engines see when a field is left empty
  const fallback = {
    titleEn: `${profile.artistName} · ${profile.role.en}`,
    titleFr: `${profile.artistName} · ${profile.role.fr}`,
    descriptionEn: getDict("en").hero.intro,
    descriptionFr: getDict("fr").hero.intro,
  };
  return (
    <>
      <PageHead title="SEO settings" sub="How the website appears in Google and when a link is shared (WhatsApp, LinkedIn, Facebook…), in French and English." />
      <SeoForm initial={seo} fallback={fallback} base={base} deploymentIndexable={isIndexableDeployment()} />
    </>
  );
}
