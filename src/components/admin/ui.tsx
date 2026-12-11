"use client";
import { createContext, useCallback, useContext, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { dateLocale, makeT, type AdminLang, type T } from "@/lib/admin/i18n";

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
              className={`px-4 py-3 rounded-lg shadow-xl text-[15px] ${x.kind === "ok" ? "bg-[var(--accent)] text-[#0d0d0c]" : "bg-[#b83a12] text-white"}`}>
              {x.text}
            </div>
          ))}
        </div>
        {dialog && (
          <div className="fixed inset-0 z-[210] grid place-items-center bg-black/60 p-4" onKeyDown={(e) => e.key === "Escape" && close(false)}>
            <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-msg" className="w-full max-w-md bg-[var(--bg-2)] p-6 rounded-xl border border-[var(--line)]">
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

const base = "w-full rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-[15px] focus:outline-none focus:border-[var(--accent)] aria-[invalid=true]:border-[#ff6b3d]";

export function Field({ label, hint, error, children, className = "" }: { label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  const t = useT();
  label = t(label); hint = hint && t(hint); error = error && t(error);
  return (
    <label className={`grid gap-1.5 content-start ${className}`}>
      <span className="text-[13px] font-medium">{label}</span>
      {children}
      {hint && !error && <span className="text-[12px] text-[var(--muted)]">{hint}</span>}
      {error && <span className="text-[13px] text-[#ff6b3d]">{error}</span>}
    </label>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${base} ${props.className ?? ""}`} />;
}
export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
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
        className={`relative h-6 w-11 rounded-full transition-colors ${checked ? "bg-[var(--accent)]" : "bg-[var(--line)]"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-[22px]" : "translate-x-0.5"}`} />
      </button>
      <span className="text-[14px]">{label}</span>
    </label>
  );
}

export function Button({ variant = "primary", className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  const t = useT();
  if (typeof p.children === "string") p = { ...p, children: t(p.children) };
  const v = {
    primary: "bg-[var(--ink)] text-[var(--bg)] hover:opacity-90",
    ghost: "border border-[var(--line)] hover:border-[var(--ink)]",
    danger: "bg-[#b83a12] text-white hover:opacity-90",
  }[variant];
  return <button type="button" {...p} className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 h-10 text-[14px] font-medium transition disabled:opacity-50 disabled:pointer-events-none ${v} ${className}`} />;
}

export function Card({ title, actions, children, className = "" }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  const t = useT();
  if (typeof title === "string") title = t(title);
  return (
    <section className={`rounded-xl border border-[var(--line)] bg-[var(--bg-2)] p-5 md:p-6 ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          {title && <h2 className="text-[18px] font-semibold tracking-tight">{title}</h2>}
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
        <h1 className="text-[28px] md:text-[34px] font-semibold tracking-[-0.03em]">{title}</h1>
        {sub && <p className="text-[var(--muted)] mt-1">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  const t = useT();
  text = t(text);
  return (
    <div className="rounded-xl border border-dashed border-[var(--line)] p-10 text-center text-[var(--muted)]">
      <p className="mb-4">{text}</p>
      {action}
    </div>
  );
}

export function Badge({ tone = "muted", children }: { tone?: "muted" | "ok" | "warn" | "info" | "danger"; children: ReactNode }) {
  const t = useT();
  if (typeof children === "string") children = t(children);
  const c = {
    muted: "bg-[var(--line)] text-[var(--ink)]",
    ok: "bg-[var(--accent)] text-[#0d0d0c]",
    warn: "bg-[#ffb13d] text-[#0d0d0c]",
    info: "bg-[#7c9cff] text-[#0d0d0c]",
    danger: "bg-[#b83a12] text-white",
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

/** Vercel functions accept request bodies up to 4.5 MB, so big photos are shrunk in the browser first. */
const MAX_UPLOAD = 4 * 1024 * 1024;

async function shrink(file: File, keepAlpha = false): Promise<Blob> {
  if (file.size <= MAX_UPLOAD || !/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const bmp = await createImageBitmap(file);
  let side = 2400;
  for (let q = 0.88; ; q -= 0.12) {
    const scale = Math.min(1, side / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, keepAlpha ? "image/webp" : "image/jpeg", q));
    if (!blob) return file;
    if (blob.size <= MAX_UPLOAD || q < 0.5) return blob;
    side = Math.round(side * 0.85);
  }
}

export type UploadFolder = "projects" | "profile" | "testimonials" | "tools" | "brands";

export async function uploadImage(file: File, folder: UploadFolder): Promise<Uploaded> {
  const blob = await shrink(file, folder === "brands");
  if (blob.size > MAX_UPLOAD) throw new Error("Image is too large (max 4 MB). Please export a smaller file.");
  const fd = new FormData();
  fd.append("folder", folder);
  fd.append("file", blob, file.name);
  const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
  const j = await res.json().catch(() => ({ ok: false, error: "Upload failed" }));
  if (!j.ok) throw new Error(j.error || "Upload failed");
  return j;
}

export function UploadButton({ folder, onUploaded, multiple, label = "Upload image", disabled, accept = "image/jpeg,image/png,image/webp,image/gif,image/avif" }: {
  folder: UploadFolder; onUploaded: (img: Uploaded) => void; multiple?: boolean; label?: string; disabled?: boolean; accept?: string;
}) {
  const toast = useToast();
  const t = useT();
  const [busy, setBusy] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={input} type="file" accept={accept} multiple={multiple} className="hidden"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          setBusy(files.length);
          for (const f of files) {
            try { onUploaded(await uploadImage(f, folder)); }
            catch (err) { toast("error", `${f.name}: ${t((err as Error).message)}`); }
            setBusy((b) => b - 1);
          }
        }} />
      <Button variant="ghost" disabled={disabled || busy > 0} onClick={() => input.current?.click()}>
        {busy > 0 ? t("Uploading… ({n})", { n: busy }) : t(label)}
      </Button>
    </>
  );
}
