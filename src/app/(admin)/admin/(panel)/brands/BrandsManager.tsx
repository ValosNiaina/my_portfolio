"use client";
import { useState } from "react";
import { deleteBrand, reorderBrands, saveBrand, saveBrandsDisplay, setBrandPublished } from "@/lib/admin/brand-actions";
import {
  Badge, Bilingual, Button, Card, Empty, Field, Input, Select, Toggle, UploadButton, useAction, useConfirm, useT,
} from "@/components/admin/ui";
import type { BrandsDisplay } from "@/content/defaults";

type Brand = {
  id: number | null; name: string; url: string; descriptionEn: string; descriptionFr: string; altText: string; since: string;
  logoUrl: string | null; logoKey: string | null; logoWidth: number | null; logoHeight: number | null;
  invertDark: boolean; permission: boolean; published: boolean;
};
const blank: Brand = {
  id: null, name: "", url: "", descriptionEn: "", descriptionFr: "", altText: "", since: "",
  logoUrl: null, logoKey: null, logoWidth: null, logoHeight: null, invertDark: false, permission: false, published: false,
};
const LOGO_ACCEPT = "image/png,image/webp,image/svg+xml,.svg,image/jpeg,image/avif";

/** Same look as the website: monochrome at rest, original colours on hover. */
function logoFilter(theme: "dark" | "light", hover: boolean, invert: boolean) {
  if (invert && theme === "dark") return { filter: "brightness(0) invert(1)", opacity: hover ? 1 : 0.6 };
  return hover ? { filter: "none", opacity: 1 } : { filter: "grayscale(1) contrast(1.1)", opacity: 0.6 };
}

function Preview({ b }: { b: Brand }) {
  const t = useT();
  if (!b.logoUrl) return <p className="text-[13px] text-[var(--muted)]">{t("Upload a logo to see the preview.")}</p>;
  const themes = [
    { key: "dark" as const, bg: "#0d0d0c", fg: "#f1efe9", line: "rgba(241,239,233,0.14)", label: t("Dark theme") },
    { key: "light" as const, bg: "#f3f1eb", fg: "#0d0d0c", line: "rgba(13,13,12,0.14)", label: t("Light theme") },
  ];
  return (
    <div className="grid gap-3" data-testid="brand-preview">
      {themes.map((th) => (
        <div key={th.key} className="rounded-lg overflow-hidden border border-[var(--line)]" style={{ background: th.bg, color: th.fg }}>
          <p className="px-3 pt-2 text-[11px] opacity-60">{th.label}</p>
          <div className="grid grid-cols-2">
            {[false, true].map((hover) => (
              <div key={String(hover)} className="flex flex-col items-center gap-2 px-3 py-4" style={{ borderTop: `1px solid ${th.line}`, borderLeft: hover ? `1px solid ${th.line}` : undefined }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.logoUrl!} alt="" className="h-10 w-auto max-w-[160px] object-contain" style={logoFilter(th.key, hover, b.invertDark)} />
                <span className="text-[11px] opacity-60">{hover ? t("On hover") : t("At rest")}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function DisplaySettings({ display }: { display: BrandsDisplay }) {
  const [v, setV] = useState(display);
  const { run, pending, fields } = useAction();
  const t = useT();
  return (
    <Card title="Section display">
      <div className="grid gap-4">
        <Toggle checked={v.marquee} onChange={(x) => setV({ ...v, marquee: x })} label="Scrolling logo band" />
        <Toggle checked={v.grid} onChange={(x) => setV({ ...v, grid: x })} label="Logo grid with names and links" />
        {fields.grid && <p className="err text-[13px]">{fields.grid}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Scroll direction">
            <Select value={v.direction} onChange={(e) => setV({ ...v, direction: e.target.value as "left" | "right" })} disabled={!v.marquee}>
              <option value="left">← {t("Right to left")}</option>
              <option value="right">→ {t("Left to right")}</option>
            </Select>
          </Field>
          <Field label="Speed (pixels per second)" error={fields.speed} hint="40 is calm, 100 is fast.">
            <Input type="number" min={10} max={200} value={v.speed} disabled={!v.marquee}
              onChange={(e) => setV({ ...v, speed: Math.round(Number(e.target.value) || 0) })} aria-invalid={!!fields.speed} />
          </Field>
        </div>
        <Toggle checked={v.pauseOnHover} onChange={(x) => setV({ ...v, pauseOnHover: x })} label="Pause the band on hover" />
        <Toggle checked={v.marqueeOnMobile} onChange={(x) => setV({ ...v, marqueeOnMobile: x })} label="Animate the band on phones" />
        <p className="text-[13px] text-[var(--muted)]">{t("Visitors who ask their device to reduce motion always see the logos without animation.")}</p>
        <div><Button disabled={pending} onClick={() => run(() => saveBrandsDisplay(v), "Display saved.")}>Save display</Button></div>
      </div>
    </Card>
  );
}

export function BrandsManager({ items, display }: { items: (Brand & { id: number })[]; display: BrandsDisplay }) {
  const [edit, setEdit] = useState<Brand | null>(null);
  const { run, pending, fields } = useAction();
  const confirm = useConfirm();
  const t = useT();
  const published = items.filter((b) => b.published).length;

  const move = (i: number, d: number) => {
    const ids = items.map((b) => b.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    run(() => reorderBrands({ ids }), "Order saved.");
  };
  const save = (b: Brand) => run(() => saveBrand(b), "Brand saved.", () => setEdit(null));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_460px] items-start">
      <div className="grid gap-6">
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => setEdit({ ...blank })}>Add a brand</Button>
            <span className="text-[13px] text-[var(--muted)]">{t("{n} published of {total}", { n: published, total: items.length })}</span>
          </div>
          {items.length === 0 ? (
            <Empty text="No brands yet. Add only companies you have worked with or that allowed you to show their logo." />
          ) : (
            <ul className="grid gap-2" aria-label={t("Brands, in display order")}>
              {items.map((b, i) => (
                <li key={b.id} className="rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-3 flex flex-wrap items-center gap-3" data-brand={b.name}>
                  <span className="inline-flex flex-col leading-none">
                    <button type="button" aria-label={t("Move up")} disabled={i === 0 || pending} onClick={() => move(i, -1)} className="px-1.5 py-0.5 disabled:opacity-25">▲</button>
                    <button type="button" aria-label={t("Move down")} disabled={i === items.length - 1 || pending} onClick={() => move(i, 1)} className="px-1.5 py-0.5 disabled:opacity-25">▼</button>
                  </span>
                  <div className="h-12 w-28 rounded-md bg-[var(--bg)] grid place-items-center overflow-hidden shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {b.logoUrl ? <img src={b.logoUrl} alt="" className="max-h-8 max-w-[96px] object-contain" /> : <span className="text-[11px] text-[var(--muted)]">{t("No logo")}</span>}
                  </div>
                  <div className="flex-1 min-w-[140px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{b.name}</p>
                      <Badge tone={b.published ? "ok" : "muted"}>{b.published ? "Published" : "Hidden"}</Badge>
                    </div>
                    {b.url && <p className="text-[12px] text-[var(--muted)] truncate max-w-[260px]">{b.url.replace(/^https:\/\//, "")}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="ghost" className="!h-8" onClick={() => setEdit({ ...b })}>Edit</Button>
                    <Button variant="ghost" className="!h-8" disabled={pending}
                      onClick={() => run(() => setBrandPublished({ id: b.id, published: !b.published }), b.published ? "Unpublished." : "Published.")}>
                      {b.published ? "Unpublish" : "Publish"}
                    </Button>
                    <Button variant="danger" className="!h-8" disabled={pending} onClick={async () => {
                      if (await confirm(t("Delete {name} and its logo?", { name: b.name }), "Delete")) {
                        run(() => deleteBrand({ id: b.id }), "Deleted.");
                        if (edit?.id === b.id) setEdit(null);
                      }
                    }}>Delete</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <DisplaySettings display={display} />
      </div>

      {edit && (
        <Card title={edit.id ? "Edit brand" : "New brand"} className="lg:sticky lg:top-6">
          <div className="grid gap-4">
            <Field label="Company name" error={fields.name}>
              <Input value={edit.name} maxLength={80} onChange={(e) => setEdit({ ...edit, name: e.target.value })} aria-invalid={!!fields.name} />
            </Field>
            <Field label="Official website" error={fields.url} hint="Optional. Full address starting with https://">
              <Input value={edit.url} placeholder="https://…" inputMode="url" onChange={(e) => setEdit({ ...edit, url: e.target.value })} aria-invalid={!!fields.url} />
            </Field>

            <div className="grid gap-2">
              <p className="text-[13px] font-medium">{t("Logo")}</p>
              <div className="flex flex-wrap items-center gap-2">
                <UploadButton folder="brands" accept={LOGO_ACCEPT} label={edit.logoUrl ? "Replace logo" : "Upload logo"}
                  onUploaded={(img) => setEdit({ ...edit, logoUrl: img.url, logoKey: img.key, logoWidth: img.width, logoHeight: img.height })} />
                {edit.logoUrl && <Button variant="ghost" onClick={() => setEdit({ ...edit, logoUrl: null, logoKey: null, logoWidth: null, logoHeight: null, published: false })}>Remove logo</Button>}
              </div>
              <p className="text-[12px] text-[var(--muted)]">{t("PNG, WebP or SVG, ideally with a transparent background. SVG files are checked and converted to an image, so no script can run.")}</p>
              {fields.logo && <p className="err text-[13px]">{t(fields.logo)}</p>}
              <Preview b={edit} />
              <Toggle checked={edit.invertDark} onChange={(x) => setEdit({ ...edit, invertDark: x })} label="Show the logo in white in the dark theme (for dark logos)" />
            </div>

            <Field label="Logo description for screen readers" hint="Optional. If empty, “Logo” and the company name are used.">
              <Input value={edit.altText} maxLength={160} placeholder={t("{name} logo", { name: edit.name || "…" })} onChange={(e) => setEdit({ ...edit, altText: e.target.value })} />
            </Field>
            <Bilingual label="Short description (optional)" multiline rows={2} en={edit.descriptionEn} fr={edit.descriptionFr}
              onEn={(x) => setEdit({ ...edit, descriptionEn: x })} onFr={(x) => setEdit({ ...edit, descriptionFr: x })} />
            <Field label="Collaboration date (optional)" error={fields.since} hint="Year (2025) or month (2025-03).">
              <Input value={edit.since} placeholder="2025-03" maxLength={7} onChange={(e) => setEdit({ ...edit, since: e.target.value })} aria-invalid={!!fields.since} />
            </Field>

            <div className="rounded-lg border border-[var(--line)] p-3 grid gap-2">
              <Toggle checked={edit.permission} onChange={(x) => setEdit({ ...edit, permission: x, published: x && edit.published })}
                label="I have worked with this company, or it allowed me to show its logo" />
              {fields.permission && <p className="err text-[13px]">{t(fields.permission)}</p>}
            </div>
            <Toggle checked={edit.published} onChange={(x) => setEdit({ ...edit, published: x })} label="Published on the website" />

            <div className="flex flex-wrap gap-2">
              <Button disabled={pending} onClick={() => save(edit)}>{pending ? "Saving…" : "Save"}</Button>
              <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
