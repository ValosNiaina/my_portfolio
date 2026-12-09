import { asc } from "drizzle-orm";
import { requireAdminPage } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { PageHead } from "@/components/admin/ui";
import { TestimonialsManager } from "./TestimonialsManager";

export default async function TestimonialsPage() {
  await requireAdminPage();
  const rows = await db().select().from(s.testimonials).orderBy(asc(s.testimonials.sort), asc(s.testimonials.id));
  return (
    <>
      <PageHead title="Testimonials" sub="Only published testimonials appear. The section is hidden while none are published." />
      <TestimonialsManager items={rows.map((r) => ({ id: r.id, name: r.name, role: r.role, textEn: r.textEn, textFr: r.textFr, photoUrl: r.photoUrl, photoKey: r.photoKey, published: r.published }))} />
    </>
  );
}
