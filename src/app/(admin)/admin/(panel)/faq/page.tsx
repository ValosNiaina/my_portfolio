import { asc } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { PageHead } from "@/components/admin/ui";
import { FaqManager } from "./FaqManager";

export default async function FaqPage() {
  await requireAdminPage();
  const rows = await db().select().from(s.faqs).orderBy(asc(s.faqs.sort), asc(s.faqs.id));
  return (
    <>
      <PageHead
        title="FAQ"
        sub="Questions and answers shown on the Services page (all published ones) and on the home page (those you choose). The section stays hidden while none are published."
      />
      <FaqManager items={rows.map((r) => ({
        id: r.id, questionEn: r.questionEn, questionFr: r.questionFr, answerEn: r.answerEn, answerFr: r.answerFr,
        categoryEn: r.categoryEn, categoryFr: r.categoryFr, onHome: r.onHome, published: r.published,
      }))} />
    </>
  );
}
