"use client";
import { useState } from "react";
import type { SeoSettings } from "@/content/defaults";
import { saveSeo } from "@/lib/admin/settings-actions";
import { Badge, Button, Card, Field, Input, Textarea, Toggle, UploadButton, useAction, useT } from "@/components/admin/ui";

type Fallback = { titleEn: string; titleFr: string; descriptionEn: string; descriptionFr: string };
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

/** Length hint: search engines cut titles around 60 characters and descriptions around 160. */
function Count({ n, max }: { n: number; max: number }) {
  return <span className={`text-[12px] tabular-nums ${n > max ? "text-[var(--warn-text,var(--danger-text))]" : "text-[var(--muted)]"}`}>{n}/{max}</span>;
}

export function SeoForm({ initial, fallback, base, deploymentIndexable }: { initial: SeoSettings; fallback: Fallback; base: string; deploymentIndexable: boolean }) {
  const [v, setV] = useState(initial);
  const [lang, setLang] = useState<"fr" | "en">("fr");
  const { run, pending, fields } = useAction();
  const t = useT();
  const L = lang === "fr" ? "Fr" : "En";
  const title = v[`title${L}`] || fallback[`title${L}`];
  const description = v[`description${L}`] || fallback[`description${L}`];
  const host = base.replace(/^https?:\/\//, "");
  const imgSrc = v.imageUrl || `/api/og?l=${lang}&s=home`;

  const text = (k: "titleEn" | "titleFr" | "descriptionEn" | "descriptionFr", max: number, multiline = false) => {
    const C = multiline ? Textarea : Input;
    const lg = k.endsWith("Fr") ? "fr" : "en";
    return (
      <Field label={`${t(k.startsWith("title") ? "Title" : "Description")} · ${lg.toUpperCase()}`} error={fields[k]}>
        <div className="grid gap-1">
          <C value={v[k]} lang={lg} rows={multiline ? 3 : undefined} placeholder={fallback[k]} aria-invalid={!!fields[k]}
            onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value })} />
          <div className="flex justify-between gap-3"><span className="text-[12px] text-[var(--muted)]">{v[k] ? "" : t("Empty: the text shown in grey is used.")}</span><Count n={(v[k] || fallback[k]).length} max={max} /></div>
        </div>
      </Field>
    );
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_440px] items-start">
      <div className="grid gap-6 min-w-0">
        <Card title="Home page title and description">
          <div className="grid gap-5" data-testid="seo-texts">
            <div className="grid gap-5 sm:grid-cols-2">{text("titleFr", 60)}{text("titleEn", 60)}</div>
            <div className="grid gap-5 sm:grid-cols-2">{text("descriptionFr", 160, true)}{text("descriptionEn", 160, true)}</div>
            <p className="text-[13px] text-[var(--muted)]">{t("Other pages use their own title. Each project can have its own title and description in its editor (Search & sharing card).")}</p>
          </div>
        </Card>

        <Card title="Share image">
          <div className="grid gap-4" data-testid="seo-image">
            <p className="text-[13px] text-[var(--muted)]">{t("Shown when the home page link is shared. Without an image, a card with your name and role is generated for each page automatically. Recommended: 1200 × 630 px; it is cropped to that size.")}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imgSrc} alt="" className="w-full max-w-[480px] aspect-[1200/630] object-cover rounded-lg border border-[var(--line)]" />
            <div className="flex flex-wrap items-center gap-3">
              <UploadButton folder="seo" label={v.imageUrl ? "Replace image" : "Upload an image"} onUploaded={(img) => setV({ ...v, imageUrl: img.url, imageKey: img.key })} />
              {v.imageUrl && <Button variant="ghost" onClick={() => setV({ ...v, imageUrl: null, imageKey: null })}>Use the generated card</Button>}
              <Badge tone={v.imageUrl ? "info" : "muted"}>{v.imageUrl ? "Your image" : "Generated card"}</Badge>
            </div>
            {v.imageUrl && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Image description · FR" hint="For screen readers."><Input lang="fr" value={v.imageAltFr} onChange={(e) => setV({ ...v, imageAltFr: e.target.value })} /></Field>
                <Field label="Image description · EN" hint="For screen readers."><Input lang="en" value={v.imageAltEn} onChange={(e) => setV({ ...v, imageAltEn: e.target.value })} /></Field>
              </div>
            )}
          </div>
        </Card>

        <Card title="Indexing">
          <div className="grid gap-4" data-testid="seo-indexing">
            <Toggle checked={v.indexing} onChange={(x) => setV({ ...v, indexing: x })} label="Let search engines index the website" />
            {!v.indexing && <p className="text-[13px] text-[var(--danger-text)]">{t("The website will ask Google and other search engines not to show it. Use this only while the site is not ready.")}</p>}
            <Field label="Google Search Console verification code (optional)" error={fields.googleVerification}
              hint="In Search Console, choose the “HTML tag” method and paste only the code between the quotes of content=&quot;…&quot;.">
              <Input value={v.googleVerification} onChange={(e) => setV({ ...v, googleVerification: e.target.value.trim() })} spellCheck={false} />
            </Field>
            <ul className="text-[13px] grid gap-1.5">
              <li>{t("Address used in links and the sitemap:")} <strong>{host}</strong></li>
              <li>{t("This deployment:")} {deploymentIndexable ? <Badge tone="ok">Can be indexed</Badge> : <Badge tone="warn">Preview, never indexed</Badge>}</li>
              <li className="flex flex-wrap gap-3 pt-1">
                <a className="underline" href="/sitemap.xml" target="_blank" rel="noopener">sitemap.xml</a>
                <a className="underline" href="/robots.txt" target="_blank" rel="noopener">robots.txt</a>
              </li>
            </ul>
          </div>
        </Card>

        <div><Button disabled={pending} onClick={() => run(() => saveSeo(v), "SEO settings saved.")}>{pending ? "Saving…" : "Save"}</Button></div>
      </div>

      <Card title="Preview" className="xl:sticky xl:top-6" actions={
        <div className="inline-flex rounded-lg border border-[var(--line)] p-0.5 text-[12px]">
          {(["fr", "en"] as const).map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}
              className={`px-2.5 h-7 rounded-md ${lang === l ? "bg-[var(--soft)] text-[var(--soft-ink)] font-medium" : "text-[var(--muted)]"}`}>{l.toUpperCase()}</button>
          ))}
        </div>
      }>
        <div className="grid gap-6" data-testid="seo-preview">
          <div>
            <p className="label mb-2 text-[12px] text-[var(--muted)]">{t("Google")}</p>
            <div className="rounded-xl bg-white text-[#202124] p-4 font-[arial,sans-serif]" data-testid="google-preview">
              <p className="text-[12px] text-[#4d5156] truncate">{host} › {lang}</p>
              <p className="text-[19px] leading-[1.3] text-[#1a0dab] mt-1 line-clamp-1">{clip(title, 62)}</p>
              <p className="text-[13.5px] leading-[1.55] text-[#4d5156] mt-1 line-clamp-2">{clip(description, 160)}</p>
            </div>
          </div>
          <div>
            <p className="label mb-2 text-[12px] text-[var(--muted)]">{t("Social networks")}</p>
            <div className="rounded-xl overflow-hidden border border-[var(--line)] bg-[var(--bg)]" data-testid="social-preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgSrc} alt="" className="w-full aspect-[1200/630] object-cover" />
              <div className="p-3">
                <p className="text-[11px] uppercase tracking-wide text-[var(--muted)]">{host}</p>
                <p className="font-semibold text-[15px] leading-snug line-clamp-2">{title}</p>
                <p className="text-[13px] text-[var(--muted)] line-clamp-2">{description}</p>
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
