"use client";
/* eslint-disable @next/next/no-img-element -- library thumbnails of the owner's own files (any size, SVG included) */
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteMedia, replaceMedia, runInventory, updateMedia } from "@/lib/admin/media-actions";
import { LIBRARY_ACCEPT, ACCEPT } from "@/lib/images/formats";
import { Badge, Button, Field, Input, Select, uploadFile, useAction, useConfirm, useLang, useT, useToast } from "@/components/admin/ui";

export type Item = {
  id: number; key: string; url: string; kind: string; mime: string; bytes: number | null; width: number | null; height: number | null;
  name: string; altEn: string; altFr: string; tags: string[]; folder: string; createdAt: string; uses: { where: string; label: string; href: string }[];
};

const size = (n: number | null) => (n == null ? "" : n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const typeLabel = (i: Item) => (i.kind === "pdf" ? "PDF" : i.kind === "video" ? (i.mime === "video/webm" ? "WebM" : "MP4") : i.mime === "image/svg+xml" ? "SVG" : "WebP");

function Thumb({ i, big = false }: { i: Item; big?: boolean }) {
  if (i.kind === "image") return <img src={i.url} alt={i.altEn || ""} loading="lazy" className={big ? "block max-h-[45vh] md:max-h-[80vh] w-auto max-w-full object-contain rounded-lg" : "max-h-full max-w-full object-contain"} />;
  if (i.kind === "video") return big ? <video src={i.url} controls preload="metadata" className="block max-h-[45vh] md:max-h-[80vh] max-w-full rounded-lg" /> : <span className="text-[28px]" aria-hidden>▶</span>;
  return <span className="grid place-items-center gap-1 text-[var(--muted)]"><span className="text-[13px] font-semibold rounded border border-[var(--line)] px-2 py-1">PDF</span></span>;
}

export function MediaLibrary({ items, focus }: { items: Item[]; focus: number | null }) {
  const t = useT();
  const lang = useLang();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [tag, setTag] = useState("");
  const [open, setOpen] = useState<number | null>(focus);
  const tags = useMemo(() => [...new Set(items.flatMap((i) => i.tags))].sort(), [items]);
  const shown = items.filter((i) => (!kind || i.kind === kind) && (!tag || i.tags.includes(tag)) &&
    (!q || [i.name, i.altEn, i.altFr, i.folder, ...i.tags].join(" ").toLowerCase().includes(q.toLowerCase())));
  const current = items.find((i) => i.id === open) ?? null;
  const { run, pending } = useAction();
  const toast = useToast();
  return (
    <>
      <div className="flex flex-wrap items-end gap-3 mb-4">
        <Field label="Search" className="flex-1 min-w-[200px]"><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Name, alt text, tag…")} data-testid="media-search" /></Field>
        <Field label="Type">
          <Select value={kind} onChange={(e) => setKind(e.target.value)} data-testid="media-kind">
            <option value="">{t("All")}</option><option value="image">{t("Images")}</option><option value="pdf">PDF</option><option value="video">{t("Videos")}</option>
          </Select>
        </Field>
        <LibraryUpload />
        <Button variant="ghost" disabled={pending} data-testid="media-inventory" onClick={() => run(() => runInventory({}), "", (r) => { if (r.ok) toast("ok", t("{n} files added.", { n: Number(r.data ?? 0) })); })}>{t("Find existing files")}</Button>
      </div>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4" data-testid="media-tags">
          {["", ...tags].map((x) => (
            <button key={x || "all"} type="button" onClick={() => setTag(x)} aria-pressed={tag === x}
              className={`h-7 px-3 rounded-full border text-[13px] ${tag === x ? "border-[var(--accent)] bg-[var(--soft)] text-[var(--soft-ink)]" : "border-[var(--line)] text-[var(--muted)]"}`}>{x ? `#${x}` : t("All tags")}</button>
          ))}
        </div>
      )}
      <p className="text-[13px] text-[var(--muted)] mb-3" data-testid="media-count">{t("{n} files", { n: shown.length })}</p>
      {shown.length === 0 ? <p className="text-[var(--muted)] py-10 text-center border border-dashed border-[var(--line)] rounded-xl">{t(items.length ? "No file matches." : "No file yet. Upload images, PDFs or short videos.")}</p> : (
        <ul className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5" data-testid="media-grid">
          {shown.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => setOpen(i.id)} data-media={i.id} data-kind={i.kind}
                className="w-full text-left rounded-xl border border-[var(--line)] bg-[var(--bg-2)] overflow-hidden hover:border-[var(--accent)] focus-visible:border-[var(--accent)]">
                <div className="aspect-[4/3] grid place-items-center p-2" style={{ backgroundImage: "conic-gradient(#0000 25%, #8881 0 50%, #0000 0 75%, #8881 0)", backgroundSize: "16px 16px" }}><Thumb i={i} /></div>
                <div className="p-2.5 border-t border-[var(--line)]">
                  <p className="truncate text-[13px] font-medium" title={i.name}>{i.name || i.key.split("/").pop()}</p>
                  <p className="text-[12px] text-[var(--muted)] truncate">{typeLabel(i)}{i.width ? ` · ${i.width}×${i.height}` : ""}{i.bytes ? ` · ${size(i.bytes)}` : ""}</p>
                  <p className="mt-1">{i.uses.length ? <Badge tone="ok">{t("Used ({n})", { n: i.uses.length })}</Badge> : <Badge>{t("Not used")}</Badge>}</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
      {current && <Detail key={current.id} i={current} lang={lang} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </>
  );
}

function LibraryUpload() {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <>
      <input ref={input} type="file" multiple accept={LIBRARY_ACCEPT} className="hidden" data-upload="library"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          for (const f of files) {
            try {
              await uploadFile(f, "library", (p) => setBusy(`${f.name} · ${Math.round(p * 100)} %`));
              toast("ok", t("File added: {name}", { name: f.name }));
            } catch (err) { toast("error", `${f.name}: ${t((err as Error).message)}`); }
          }
          setBusy(null);
          router.refresh();
        }} />
      <Button disabled={!!busy} onClick={() => input.current?.click()} data-testid="media-upload">{busy ?? t("Upload files")}</Button>
    </>
  );
}

function Detail({ i, onClose, onOpen }: { i: Item; lang: string; onClose: () => void; onOpen: (id: number) => void }) {
  const t = useT();
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const [v, setV] = useState({ name: i.name, altEn: i.altEn, altFr: i.altFr, tags: i.tags.join(", ") });
  const { run, pending } = useAction();
  const rep = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState<string | null>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[150] bg-black/50 grid place-items-center p-3 sm:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={i.name || t("File")} data-testid="media-detail" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[960px] max-h-[92vh] overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] shadow-[var(--shadow-lg)] grid md:grid-cols-[1.1fr_1fr]">
        <div className="min-w-0 grid place-items-center p-4 min-h-[220px] bg-[var(--bg-3)]">
          <Thumb i={i} big />
          {i.kind === "pdf" && <a className="admin-link mt-3 text-[14px]" href={i.url} target="_blank" rel="noreferrer">{t("Open the PDF")} ↗</a>}
        </div>
        <div className="p-5 grid gap-4 content-start">
          <div className="flex items-start justify-between gap-3">
            <p className="text-[13px] text-[var(--muted)]">{typeLabel(i)}{i.width ? ` · ${i.width}×${i.height}` : ""}{i.bytes ? ` · ${size(i.bytes)}` : ""}</p>
            <button type="button" onClick={onClose} aria-label={t("Close")} className="px-2 text-[20px] leading-none text-[var(--muted)] hover:text-current">×</button>
          </div>
          <div className="flex gap-2">
            <Input readOnly value={i.url} aria-label={t("Address")} className="text-[13px]" data-testid="media-url" onFocus={(e) => e.target.select()} />
            <Button variant="ghost" onClick={async () => { await navigator.clipboard?.writeText(i.url).catch(() => {}); toast("ok", t("Address copied.")); }}>{t("Copy")}</Button>
          </div>
          <Field label="Name"><Input value={v.name} maxLength={200} onChange={(e) => setV({ ...v, name: e.target.value })} data-testid="media-name" /></Field>
          {i.kind === "image" && <>
            <Field label="Alt text (EN)" hint="Describes the image for screen readers and search engines."><Input value={v.altEn} maxLength={300} onChange={(e) => setV({ ...v, altEn: e.target.value })} data-testid="media-alt-en" /></Field>
            <Field label="Alt text (FR)"><Input value={v.altFr} maxLength={300} onChange={(e) => setV({ ...v, altFr: e.target.value })} data-testid="media-alt-fr" /></Field>
          </>}
          <Field label="Tags" hint="Separated by commas, e.g. logo, branding."><Input value={v.tags} onChange={(e) => setV({ ...v, tags: e.target.value })} data-testid="media-tags-input" /></Field>
          <div><Button disabled={pending} data-testid="media-save" onClick={() => run(() => updateMedia({ id: i.id, name: v.name, altEn: v.altEn, altFr: v.altFr, tags: v.tags.split(",").map((x) => x.trim()).filter(Boolean) }), "Saved.")}>{t("Save")}</Button></div>
          <div className="border-t border-[var(--line)] pt-4">
            <p className="text-[14px] font-medium mb-2">{t("Used in")}</p>
            {i.uses.length === 0 ? <p className="text-[13px] text-[var(--muted)]">{t("Not used on the site.")}</p> : (
              <ul className="grid gap-1 text-[14px]" data-testid="media-uses">
                {i.uses.map((u, k) => <li key={k}><span className="text-[var(--muted)]">{t(u.where)}</span> · <Link className="admin-link" href={u.href}>{u.label || t(u.where)}</Link></li>)}
              </ul>
            )}
          </div>
          <div className="border-t border-[var(--line)] pt-4 flex flex-wrap gap-2">
            <input ref={rep} type="file" className="hidden" accept={i.kind === "image" ? ACCEPT : i.kind === "pdf" ? "application/pdf,.pdf" : "video/mp4,video/webm,.mp4,.webm"} data-testid="media-replace-input"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  const up = await uploadFile(f, "library", (p) => setReplacing(`${Math.round(p * 100)} %`));
                  setReplacing(null);
                  run(() => replaceMedia({ id: i.id, newKey: up.key }), "", (r) => {
                    if (r.ok && r.data) { toast("ok", t("File replaced everywhere it was used.")); onOpen(r.data.id); router.refresh(); }
                  });
                } catch (err) { setReplacing(null); toast("error", t((err as Error).message)); }
              }} />
            <Button variant="ghost" disabled={pending || !!replacing} onClick={() => rep.current?.click()} data-testid="media-replace">{replacing ?? t("Replace the file")}</Button>
            <Button variant="danger" disabled={pending || i.uses.length > 0} data-testid="media-delete" title={i.uses.length ? t("Used on the site: remove it from those places first.") : undefined}
              onClick={async () => { if (await confirm("Delete this file? It stays in the trash for 30 days, then it is removed for good.")) run(() => deleteMedia({ id: i.id }), "File deleted.", (r) => r.ok && onClose()); }}>
              {t("Delete")}
            </Button>
            {i.uses.length > 0 && <p className="w-full text-[12px] text-[var(--muted)]">{t("Used on the site: remove it from those places first.")}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
