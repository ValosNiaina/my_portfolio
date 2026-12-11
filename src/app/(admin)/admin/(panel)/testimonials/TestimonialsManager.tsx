"use client";
import { useState } from "react";
import { deleteTestimonial, saveTestimonial, setTestimonialPublished } from "@/lib/admin/testimonial-actions";
import { Badge, Bilingual, Button, Card, Empty, Field, Input, Toggle, UploadButton, useAction, useConfirm, useT } from "@/components/admin/ui";

type T = { id: number | null; name: string; role: string; textEn: string; textFr: string; photoUrl: string | null; photoKey: string | null; published: boolean };
const blank: T = { id: null, name: "", role: "", textEn: "", textFr: "", photoUrl: null, photoKey: null, published: false };

export function TestimonialsManager({ items }: { items: (T & { id: number })[] }) {
  const [edit, setEdit] = useState<T | null>(null);
  const { run, pending, fields } = useAction();
  const confirm = useConfirm();
  const tr = useT();

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_440px] items-start">
      <div className="grid gap-3">
        <div><Button onClick={() => setEdit({ ...blank })}>Add testimonial</Button></div>
        {items.length === 0 ? <Empty text="No testimonials yet. Add real client feedback when you have it." /> : items.map((t) => (
          <div key={t.id} className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-4 flex gap-4 items-start">
            <div className="h-12 w-12 rounded-full bg-[var(--line)] overflow-hidden shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {t.photoUrl && <img src={t.photoUrl} alt="" className="h-full w-full object-cover" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">{t.name}</p>
                <Badge tone={t.published ? "ok" : "muted"}>{t.published ? "Published" : "Hidden"}</Badge>
              </div>
              <p className="text-[13px] text-[var(--muted)]">{t.role}</p>
              <p className="text-[14px] mt-2 line-clamp-3">{t.textEn || t.textFr}</p>
              <div className="flex flex-wrap gap-2 mt-3">
                <Button variant="ghost" className="!h-8" onClick={() => setEdit({ ...t })}>Edit</Button>
                <Button variant="ghost" className="!h-8" disabled={pending}
                  onClick={() => run(() => setTestimonialPublished({ id: t.id, published: !t.published }), t.published ? "Unpublished." : "Published.")}>
                  {t.published ? "Unpublish" : "Publish"}
                </Button>
                <Button variant="danger" className="!h-8" disabled={pending} onClick={async () => {
                  if (await confirm(tr("Delete the testimonial from {name}?", { name: t.name }))) { run(() => deleteTestimonial({ id: t.id }), "Deleted."); if (edit?.id === t.id) setEdit(null); }
                }}>Delete</Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {edit && (
        <Card title={edit.id ? "Edit testimonial" : "New testimonial"} className="lg:sticky lg:top-6">
          <div className="grid gap-4">
            <Field label="Client name" error={fields.name}><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Position / company"><Input value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })} /></Field>
            <Bilingual label="Testimonial" multiline rows={5} en={edit.textEn} fr={edit.textFr} errorEn={fields.textEn}
              onEn={(v) => setEdit({ ...edit, textEn: v })} onFr={(v) => setEdit({ ...edit, textFr: v })} />
            <div className="flex flex-wrap items-center gap-3">
              <div className="h-14 w-14 rounded-full bg-[var(--line)] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {edit.photoUrl && <img src={edit.photoUrl} alt={tr("Preview")} className="h-full w-full object-cover" />}
              </div>
              <UploadButton folder="testimonials" label={edit.photoUrl ? "Replace photo" : "Add photo (optional)"} onUploaded={(img) => setEdit({ ...edit, photoUrl: img.url, photoKey: img.key })} />
              {edit.photoUrl && <Button variant="ghost" onClick={() => setEdit({ ...edit, photoUrl: null, photoKey: null })}>Remove</Button>}
            </div>
            <Toggle checked={edit.published} onChange={(v) => setEdit({ ...edit, published: v })} label="Published on the website" />
            <div className="flex gap-2">
              <Button disabled={pending} onClick={() => run(() => saveTestimonial(edit), "Testimonial saved.", () => setEdit(null))}>{pending ? "Saving…" : "Save"}</Button>
              <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
