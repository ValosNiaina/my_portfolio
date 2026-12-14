"use client";
import { MediaPickerButton } from "./MediaPicker";
import { createContext, useCallback, useContext, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { dateLocale, makeT, type AdminLang, type T } from "@/lib/admin/i18n";
import { ACCEPT, CHUNK_BYTES, checkNameAndType, FORMAT_LABEL, MAX_SVG_MB, MAX_UPLOAD_MB, sniff, type ImageFormat } from "@/lib/images/formats";

/* ── Language ─────────────────────────────────────────── */

const LangCtx = createContext<AdminLang>("en");
export const useLang = () => useContext(LangCtx);
export function useT(): T { const l = useContext(LangCtx); return makeT(l); }
export function useDateLocale() { return dateLocale(useContext(LangCtx)); }

/* ── Toasts ───────────────────────────────────────────── */

type Toast = { id: number; kind: "ok" | "error"; text: string };
const ToastCtx = createContext<(kind: Toast["kind"], text: string) => void>(() => {});
const ConfirmCtx = createContext<(msg: string, danger?: string) => Promise<boolean>>(async () => false);

export function AdminProviders({ children, lang = "en" }: { children: ReactNode; lang?: AdminLang }) {
  const t = makeT(lang);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list, { id, kind, text: t(text) }]);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), kind === "error" ? 7000 : 3500);
  }, [t]);

  const [dialog, setDialog] = useState<{ msg: string; danger: string } | null>(null);
  const resolver = useRef<(v: boolean) => void>(() => {});
  const confirm = useCallback((msg: string, danger = "Delete") => {
    setDialog({ msg: t(msg), danger: t(danger) });
    return new Promise<boolean>((res) => { resolver.current = res; });
  }, [t]);
  const close = (v: boolean) => { resolver.current(v); setDialog(null); };

  return (
    <LangCtx.Provider value={lang}>
    <ToastCtx.Provider value={push}>
      <ConfirmCtx.Provider value={confirm}>
        {children}
        <div className="fixed bottom-4 right-4 z-[200] flex flex-col gap-2 w-[min(380px,calc(100vw-2rem))]" aria-live="polite">
          {toasts.map((x) => (
            <div key={x.id} role={x.kind === "error" ? "alert" : "status"}
              className={`flex items-start gap-2.5 px-4 py-3 rounded-xl border bg-[var(--bg-2)] shadow-[var(--shadow-lg)] text-[15px] ${x.kind === "ok" ? "border-[var(--accent)]" : "border-[var(--danger)]"}`}>
              <span aria-hidden className={`mt-[3px] grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] font-bold ${x.kind === "ok" ? "bg-[var(--accent-strong)] text-[var(--on-accent)]" : "bg-[var(--danger)] text-[var(--on-danger)]"}`}>{x.kind === "ok" ? "✓" : "!"}</span>
              {x.text}
            </div>
          ))}
        </div>
        {dialog && (
          <div className="fixed inset-0 z-[210] grid place-items-center bg-[rgba(15,23,42,0.55)] backdrop-blur-[2px] p-4" onKeyDown={(e) => e.key === "Escape" && close(false)}>
            <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-msg" className="w-full max-w-md bg-[var(--bg-2)] p-6 rounded-2xl border border-[var(--line)] shadow-[var(--shadow-lg)]">
              <p id="confirm-msg" className="text-[17px] mb-6">{dialog.msg}</p>
              <div className="flex justify-end gap-3">
                <Button variant="ghost" onClick={() => close(false)} autoFocus>{t("Cancel")}</Button>
                <Button variant="danger" onClick={() => close(true)}>{dialog.danger}</Button>
              </div>
            </div>
          </div>
        )}
      </ConfirmCtx.Provider>
    </ToastCtx.Provider>
    </LangCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
export const useConfirm = () => useContext(ConfirmCtx);

type Result = { ok: true; data?: unknown; message?: string } | { ok: false; error: string; fields?: Record<string, string> };

/** Runs a server action with pending state, toasts and a refresh of server data. */
export function useAction() {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [fields, setFields] = useState<Record<string, string>>({});
  const run = useCallback(
    <R extends Result>(fn: () => Promise<R>, success = "Saved.", after?: (r: R) => void) =>
      new Promise<R>((resolve) =>
        start(async () => {
          const r = await fn();
          if (r.ok) {
            setFields({});
            if (success) toast("ok", r.message ?? success);
            after?.(r);
            router.refresh();
          } else {
            setFields(r.fields ?? {});
            toast("error", r.error);
          }
          resolve(r);
        }),
      ),
    [toast, router],
  );
  return { run, pending, fields };
}

/* ── Form controls ────────────────────────────────────── */

const base = "w-full rounded-lg border border-[var(--line)] bg-[var(--bg-2)] px-3 py-2.5 text-[15px] transition-[border-color,box-shadow] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--accent)] focus:ring-[3px] focus:ring-[var(--soft)] disabled:opacity-60 aria-[invalid=true]:border-[var(--danger)]";

export function Field({ label, hint, error, children, className = "" }: { label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  const t = useT();
  label = t(label); hint = hint && t(hint); error = error && t(error);
  return (
    <label className={`grid gap-1.5 content-start ${className}`}>
      <span className="text-[13px] font-medium">{label}</span>
      {children}
      {hint && !error && <span className="text-[12px] text-[var(--muted)]">{hint}</span>}
      {error && <span className="text-[13px] text-[var(--danger-text)]">{error}</span>}
    </label>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${base} ${props.className ?? ""}`} />;
}
export function Textarea(props: React.ComponentProps<"textarea">) {
  return <textarea rows={4} {...props} className={`${base} resize-y ${props.className ?? ""}`} />;
}
export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${base} ${props.className ?? ""}`} />;
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  const t = useT();
  label = t(label);
  return (
    <label className="inline-flex items-center gap-3 cursor-pointer select-none">
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 rounded-full transition-colors ${checked ? "bg-[var(--accent-strong)]" : "bg-[var(--line)]"}`}>
        <span className={`absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-[22px]" : "translate-x-0.5"}`} />
      </button>
      <span className="text-[14px]">{label}</span>
    </label>
  );
}

export function Button({ variant = "primary", className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  const t = useT();
  if (typeof p.children === "string") p = { ...p, children: t(p.children) };
  const v = {
    primary: "bg-[var(--accent-strong)] text-[var(--on-accent)] shadow-[var(--shadow)] hover:brightness-110",
    ghost: "border border-[var(--line)] bg-[var(--bg-2)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]",
    danger: "bg-[var(--danger)] text-[var(--on-danger)] hover:brightness-110",
  }[variant];
  return <button type="button" {...p} className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 h-10 text-[14px] font-medium transition disabled:opacity-50 disabled:pointer-events-none ${v} ${className}`} />;
}

export function Card({ title, actions, children, className = "" }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  const t = useT();
  if (typeof title === "string") title = t(title);
  return (
    <section className={`rounded-2xl border border-[var(--line)] bg-[var(--bg-2)] shadow-[var(--shadow)] p-5 md:p-6 ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          {title && <h2 className={`text-[17px] font-semibold tracking-tight ${actions ? "pt-1.5" : ""}`}>{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  const t = useT();
  title = t(title); sub = sub && t(sub);
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div>
        <h1 className="text-[26px] md:text-[30px] font-semibold tracking-[-0.03em] leading-tight">{title}</h1>
        {sub && <p className="text-[var(--muted)] text-[15px] mt-1.5 max-w-[75ch]">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  const t = useT();
  text = t(text);
  return (
    <div className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--bg-2)] p-10 text-center text-[var(--muted)]">
      <p className="mb-4">{text}</p>
      {action}
    </div>
  );
}

export function Badge({ tone = "muted", children }: { tone?: "muted" | "ok" | "warn" | "info" | "danger"; children: ReactNode }) {
  const t = useT();
  if (typeof children === "string") children = t(children);
  const c = {
    muted: "bg-[var(--bg-3)] text-[var(--muted)] ring-1 ring-inset ring-[var(--line)]",
    ok: "bg-[var(--soft)] text-[var(--soft-ink)] ring-1 ring-inset ring-[color-mix(in_srgb,var(--accent)_35%,transparent)]",
    warn: "bg-[color-mix(in_srgb,var(--warn)_16%,transparent)] text-[var(--warn-text)] ring-1 ring-inset ring-[color-mix(in_srgb,var(--warn)_40%,transparent)]",
    info: "bg-[color-mix(in_srgb,var(--info)_14%,transparent)] text-[var(--info-text)] ring-1 ring-inset ring-[color-mix(in_srgb,var(--info)_35%,transparent)]",
    danger: "bg-[color-mix(in_srgb,var(--danger)_14%,transparent)] text-[var(--danger-text)] ring-1 ring-inset ring-[color-mix(in_srgb,var(--danger)_35%,transparent)]",
  }[tone];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap ${c}`}>{children}</span>;
}

/** Two inputs side by side: English and French. */
export function Bilingual({ label, en, fr, onEn, onFr, multiline, rows, errorEn, errorFr, hint }: {
  label: string; en: string; fr: string; onEn: (v: string) => void; onFr: (v: string) => void;
  multiline?: boolean; rows?: number; errorEn?: string; errorFr?: string; hint?: string;
}) {
  const C = multiline ? Textarea : Input;
  const t = useT();
  label = t(label);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={`${label} · EN`} error={errorEn} hint={hint}>
        <C value={en} onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => onEn(e.target.value)} rows={rows} aria-invalid={!!errorEn} lang="en" />
      </Field>
      <Field label={`${label} · FR`} error={errorFr} hint={hint}>
        <C value={fr} onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => onFr(e.target.value)} rows={rows} aria-invalid={!!errorFr} lang="fr" />
      </Field>
    </div>
  );
}

/* ── Image upload ─────────────────────────────────────── */

export type Uploaded = { url: string; key: string; width: number; height: number };
export type UploadResult = Uploaded & { format: ImageFormat | string; stored: string; animated: boolean; converted: boolean; keptOriginal: boolean; bytes: number };
export type UploadFolder = "projects" | "profile" | "testimonials" | "tools" | "brands" | "seo" | "library" | "downloads" | "client";

class UploadFail extends Error {}

/** One request with upload progress (fetch can't report it). */
function send(url: string, body: FormData | string, onProgress?: (sent: number) => void) {
  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("POST", url);
    if (typeof body === "string") x.setRequestHeader("Content-Type", "application/json");
    x.upload.onprogress = (e) => onProgress?.(e.loaded);
    x.onload = () => {
      let j: Record<string, unknown> = {};
      try { j = JSON.parse(x.responseText); } catch { /* not JSON */ }
      if (x.status === 413) return reject(new UploadFail("The file is too large for the server."));
      if (x.status >= 200 && x.status < 300 && j.ok) resolve(j);
      else reject(new UploadFail(String(j.error || "Upload failed. Please try again.")));
    };
    x.onerror = () => reject(new UploadFail("Network error. Check your connection and try again."));
    x.ontimeout = () => reject(new UploadFail("The upload took too long. Please try again."));
    x.timeout = 120_000;
    x.send(body);
  });
}

/** Early checks in the browser (the server checks everything again). Returns the real format. */
export async function precheck(file: File): Promise<ImageFormat> {
  const why = checkNameAndType(file.name, file.type);
  if (why) throw new UploadFail(why);
  if (file.size === 0) throw new UploadFail("The file is empty.");
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) throw new UploadFail(`The file is larger than ${MAX_UPLOAD_MB} MB.`);
  const kind = sniff(new Uint8Array(await file.slice(0, 4096).arrayBuffer()));
  if (!kind) throw new UploadFail("This file is not a supported image.");
  if ("unsupported" in kind) throw new UploadFail(`${kind.unsupported} files are not supported. Export the image as PNG, JPEG or WebP.`);
  if (kind.format === "svg" && file.size > MAX_SVG_MB * 1024 * 1024) throw new UploadFail(`SVG files are limited to ${MAX_SVG_MB} MB.`);
  return kind.format;
}

/** Sends a file (in pieces when large) and returns the stored image. Progress goes from 0 to 1. */
export async function uploadImage(file: File, folder: UploadFolder, onProgress?: (p: number) => void): Promise<UploadResult> {
  await precheck(file);
  return uploadFile(file, folder, onProgress);
}

/** Same transfer as uploadImage (in pieces above 3.5 MB), without the image-only pre-check: the server decides. */
export async function uploadFile(file: File, folder: UploadFolder, onProgress?: (p: number) => void): Promise<UploadResult> {
  if (file.size <= CHUNK_BYTES) {
    const fd = new FormData();
    fd.append("folder", folder);
    fd.append("file", file, file.name);
    return (await send("/api/admin/upload", fd, (n) => onProgress?.(Math.min(0.95, n / file.size)))) as unknown as UploadResult;
  }
  const id = crypto.randomUUID();
  const parts = Math.ceil(file.size / CHUNK_BYTES);
  for (let i = 0; i < parts; i++) {
    const fd = new FormData();
    fd.append("id", id);
    fd.append("index", String(i));
    fd.append("chunk", file.slice(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES));
    let tries = 0;
    for (;;) {
      try { await send("/api/admin/upload/part", fd, (n) => onProgress?.(Math.min(0.95, (i * CHUNK_BYTES + n) / file.size))); break; }
      catch (e) { if (++tries >= 3 || !(e as Error).message.startsWith("Network")) throw e; await new Promise((r) => setTimeout(r, 800 * tries)); }
    }
  }
  onProgress?.(0.96);
  return (await send("/api/admin/upload/complete", JSON.stringify({ id, parts, size: file.size, folder, name: file.name, type: file.type }))) as unknown as UploadResult;
}

type Job = { id: number; name: string; size: number; format: string; preview: string | null; progress: number; status: "checking" | "uploading" | "processing" | "done" | "error"; message: string };

const fmtSize = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
/** Formats every current browser can show before the upload (HEIC and TIFF only in Safari). */
const PREVIEWABLE: ImageFormat[] = ["jpeg", "png", "gif", "webp", "avif", "bmp", "ico", "svg"];

/**
 * File picker + progress list. Each file shows a preview (when the browser can
 * draw that format), its name, real format and size, a progress bar while it
 * is sent and converted, then the result or a clear error.
 */
export function UploadButton({ folder, onUploaded, multiple, label = "Upload image", disabled }: {
  folder: UploadFolder; onUploaded: (img: Uploaded) => void; multiple?: boolean; label?: string; disabled?: boolean;
}) {
  const t = useT();
  const [jobs, setJobs] = useState<Job[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const seq = useRef(0);
  const busy = jobs.some((j) => j.status === "checking" || j.status === "uploading" || j.status === "processing");
  const patch = (id: number, p: Partial<Job>) => setJobs((js) => js.map((j) => (j.id === id ? { ...j, ...p } : j)));
  const dismiss = (id: number) => setJobs((js) => { const j = js.find((x) => x.id === id); if (j?.preview) URL.revokeObjectURL(j.preview); return js.filter((x) => x.id !== id); });

  const run = async (file: File, id: number) => {
    let format: ImageFormat;
    try {
      format = await precheck(file);
    } catch (e) {
      return patch(id, { status: "error", message: t((e as Error).message) });
    }
    const preview = PREVIEWABLE.includes(format) ? URL.createObjectURL(file) : null;
    patch(id, { format: FORMAT_LABEL[format], preview, status: "uploading" });
    try {
      const r = await uploadImage(file, folder, (p) => patch(id, { progress: p, status: p >= 0.95 ? "processing" : "uploading" }));
      onUploaded({ url: r.url, key: r.key, width: r.width, height: r.height });
      const notes = [
        r.stored === "svg" ? t("kept as SVG (vector)") : r.converted ? t("converted to WebP") : t("optimised WebP"),
        r.animated ? t("animation kept") : "",
        r.keptOriginal ? t("original file kept") : "",
      ].filter(Boolean).join(" · ");
      patch(id, { status: "done", progress: 1, message: `${notes} · ${r.width}×${r.height} · ${fmtSize(r.bytes)}` });
      window.setTimeout(() => dismiss(id), 8000);
    } catch (e) {
      patch(id, { status: "error", message: t((e as Error).message) });
    }
  };

  return (
    <div className="grid gap-2 justify-items-start">
      <input ref={input} type="file" accept={ACCEPT} multiple={multiple} className="hidden" data-upload={folder}
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          const added = files.map((f) => ({ file: f, job: { id: ++seq.current, name: f.name, size: f.size, format: "…", preview: null, progress: 0, status: "checking" as const, message: "" } }));
          setJobs((js) => [...js.filter((j) => j.status !== "done"), ...added.map((a) => a.job)]);
          // one after the other, so a gallery keeps the order the files were picked in
          for (const a of added) await run(a.file, a.job.id);
        }} />
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" disabled={disabled || busy} onClick={() => input.current?.click()}>
          {busy ? t("Uploading…") : t(label)}
        </Button>
        {folder !== "library" && <MediaPickerButton disabled={disabled || busy} onPick={onUploaded} />}
      </div>
      {jobs.length > 0 && (
        <ul className="grid gap-2 w-full min-w-[260px] max-w-[460px]" aria-live="polite" aria-label={t("Uploads")}>
          {jobs.map((j) => (
            <li key={j.id} className={`flex gap-3 items-center rounded-lg border p-2 text-[13px] ${j.status === "error" ? "border-[var(--danger)]" : "border-[var(--line)]"}`} data-upload-status={j.status}>
              <div className="h-12 w-12 shrink-0 rounded-md bg-[var(--line)] grid place-items-center overflow-hidden" style={{ backgroundImage: "conic-gradient(#0000 25%, #ffffff10 0 50%, #0000 0 75%, #ffffff10 0)", backgroundSize: "12px 12px" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {j.preview ? <img src={j.preview} alt="" className="max-h-full max-w-full object-contain" onError={() => patch(j.id, { preview: null })} />
                  : <span className="text-[10px] font-semibold text-[var(--muted)]">{j.format}</span>}
              </div>
              <div className="flex-1 min-w-0">
                <p className="truncate font-medium" title={j.name}>{j.name}</p>
                <p className="text-[12px] text-[var(--muted)]">{j.format} · {fmtSize(j.size)}</p>
                {(j.status === "uploading" || j.status === "processing" || j.status === "checking") && (
                  <div className="mt-1">
                    <div className="h-1.5 rounded-full bg-[var(--line)] overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(j.progress * 100)} aria-label={j.name}>
                      <div className="h-full bg-[var(--accent)] transition-[width] duration-200" style={{ width: `${Math.round(j.progress * 100)}%` }} />
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--muted)]">{j.status === "processing" ? t("Checking and optimising…") : j.status === "checking" ? t("Checking…") : `${Math.round(j.progress * 100)} %`}</p>
                  </div>
                )}
                {j.status === "done" && <p className="text-[12px] text-[var(--accent-text)]">✓ {j.message}</p>}
                {j.status === "error" && <p className="text-[12px] text-[var(--danger-text)]" role="alert">{j.message}</p>}
              </div>
              {(j.status === "done" || j.status === "error") && (
                <button type="button" onClick={() => dismiss(j.id)} className="self-start px-1.5 text-[var(--muted)] hover:text-current" aria-label={t("Dismiss")}>×</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
