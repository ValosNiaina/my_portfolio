"use client";
import { useState } from "react";
import type { Profile } from "@/content/defaults";
import { saveProfile } from "@/lib/admin/settings-actions";
import { Bilingual, Button, Card, Field, Input, Textarea, UploadButton, useAction, useT } from "@/components/admin/ui";

export function ProfileForm({ initial }: { initial: Profile }) {
  const [p, setP] = useState(initial);
  const { run, pending, fields } = useAction();
  const t = useT();
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));
  const bio = (l: "en" | "fr") => p.bio[l].join("\n\n");
  const setBio = (l: "en" | "fr", v: string) => set("bio", { ...p.bio, [l]: v.split(/\n\s*\n/) });
  const save = (next = p) => run(() => saveProfile(next), "Profile saved.");

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card title="Photo" className="lg:order-2 content-start">
        <div className="aspect-[4/5] rounded-lg overflow-hidden bg-[var(--line)] mb-4 grid place-items-center">
          {p.photoUrl
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={p.photoUrl} alt={t("Profile preview")} className="h-full w-full object-cover" />
            : <span className="text-[var(--muted)] text-[14px]">{t("No photo. The About section shows text only.")}</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          <UploadButton folder="profile" label={p.photoUrl ? "Replace photo" : "Upload photo"}
            onUploaded={(img) => { const next = { ...p, photoUrl: img.url, photoKey: img.key }; setP(next); save(next); }} />
          {p.photoUrl && (
            <Button variant="ghost" disabled={pending} onClick={() => { const next = { ...p, photoUrl: null, photoKey: null }; setP(next); save(next); }}>Remove</Button>
          )}
        </div>
        <p className="text-[12px] text-[var(--muted)] mt-3">{t("Photo changes are saved immediately.")}</p>
      </Card>

      <Card title="Identity" className="lg:col-span-2">
        <div className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Artist name (public)" error={fields.artistName}><Input value={p.artistName} onChange={(e) => set("artistName", e.target.value)} /></Field>
            <Field label="Full name (used in the biography)" error={fields.fullName}><Input value={p.fullName} onChange={(e) => set("fullName", e.target.value)} /></Field>
            <Field label="Location"><Input value={p.location} onChange={(e) => set("location", e.target.value)} /></Field>
            <Field label="Public email" error={fields.email}><Input type="email" value={p.email} onChange={(e) => set("email", e.target.value)} /></Field>
          </div>
          <Bilingual label="Role / title" en={p.role.en} fr={p.role.fr} onEn={(v) => set("role", { ...p.role, en: v })} onFr={(v) => set("role", { ...p.role, fr: v })} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Biography · EN" hint="Separate paragraphs with an empty line."><Textarea rows={12} value={bio("en")} onChange={(e) => setBio("en", e.target.value)} lang="en" /></Field>
            <Field label="Biographie · FR" hint="Séparez les paragraphes par une ligne vide."><Textarea rows={12} value={bio("fr")} onChange={(e) => setBio("fr", e.target.value)} lang="fr" /></Field>
          </div>
          <div><Button disabled={pending} onClick={() => save()}>{pending ? "Saving…" : "Save profile"}</Button></div>
        </div>
      </Card>
    </div>
  );
}
