"use client";
import { useRef, useState } from "react";
import { clearDownload, setDownload } from "@/lib/admin/download-actions";
import { Badge, Button, Card, Select, uploadFile, useAction, useConfirm, useDateLocale, useT } from "@/components/admin/ui";

export type SlotView = {
  doc: "cv" | "portfolio"; lang: "en" | "fr";
  file: { key: string; url: string; name: string; bytes: number; updatedAt: string } | null;
  missing: boolean; total: number; recent: number;
};

const DOC_TITLE = { cv: "CV", portfolio: "Portfolio PDF" } as const;
const LANG_TITLE = { en: "English", fr: "French" } as const;
const size = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Slot({ s, library }: { s: SlotView; library: { key: string; name: string }[] }) {
  const t = useT();
  const locale = useDateLocale();
  const confirm = useConfirm();
  const { run, pending } = useAction();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const busy = pending || progress !== null;

  const upload = async (file: File) => {
    setError("");
    if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") return setError(t("Only PDF files are accepted here."));
    setProgress(0);
    try {
      const r = await uploadFile(file, "downloads", (p) => setProgress(p));
      await run(() => setDownload({ doc: s.doc, lang: s.lang, key: r.key }), s.file ? "PDF replaced." : "PDF online.");
    } catch (e) {
      setError(t((e as Error).message));
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="rounded-xl border border-[var(--line)] p-4 grid gap-3 content-start min-w-0" data-testid={`dl-${s.doc}-${s.lang}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium">{t(LANG_TITLE[s.lang])}</p>
        {s.file ? <Badge tone="ok">{t("Online")}</Badge> : <Badge>{t("Hidden on the site")}</Badge>}
      </div>
      {s.file ? (
        <div className="grid gap-1 text-[14px] min-w-0">
          <a href={s.file.url} target="_blank" rel="noreferrer" className="admin-link truncate" data-testid="dl-file">{s.file.name || s.file.key.split("/").pop()} ↗</a>
          <p className="text-[var(--muted)]">{size(s.file.bytes)} · {t("Updated {date}", { date: new Date(s.file.updatedAt).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }) })}</p>
          <p data-testid="dl-count">{s.total === 1 ? t("1 download") : t("{n} downloads", { n: s.total })} <span className="text-[var(--muted)]">· {t("{n} in the last 30 days", { n: s.recent })}</span></p>
        </div>
      ) : (
        <p className="text-[14px] text-[var(--muted)]">{t(s.missing ? "The file was deleted from the media library. Upload it again." : "No file yet: the button is hidden on the site for this language.")}</p>
      )}
      <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" data-upload={`downloads-${s.doc}-${s.lang}`}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
      <div className="flex flex-wrap gap-2">
        <Button variant={s.file ? "ghost" : "primary"} disabled={busy} onClick={() => input.current?.click()}>
          {progress !== null ? t("Uploading… {p}%", { p: Math.round(progress * 100) }) : t(s.file ? "Replace the PDF" : "Upload a PDF")}
        </Button>
        {s.file && (
          <Button variant="ghost" disabled={busy} data-testid="dl-remove"
            onClick={async () => { if (await confirm(t("Take this PDF offline? The button disappears from the site; the file stays in the media library."))) run(() => clearDownload({ doc: s.doc, lang: s.lang }), "PDF taken offline."); }}>
            {t("Take offline")}
          </Button>
        )}
      </div>
      {library.length > 0 && (
        <label className="grid gap-1 text-[13px] text-[var(--muted)]">
          {t("Or use a PDF already in the media library")}
          <Select value="" disabled={busy} data-testid="dl-pick" onChange={(e) => { const key = e.target.value; if (key) run(() => setDownload({ doc: s.doc, lang: s.lang, key }), "PDF online."); }}>
            <option value="">{t("Choose…")}</option>
            {library.filter((l) => l.key !== s.file?.key).map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}
          </Select>
        </label>
      )}
      {error && <p role="alert" className="text-[13px] text-[var(--danger-text)]" data-testid="dl-error">{error}</p>}
    </div>
  );
}

export function DownloadsClient({ slots, library }: { slots: SlotView[]; library: { key: string; name: string }[] }) {
  const t = useT();
  return (
    <>
      {(["cv", "portfolio"] as const).map((doc) => (
        <Card key={doc} title={t(DOC_TITLE[doc])} className="mb-6">
          <div className="grid gap-4 md:grid-cols-2">
            {slots.filter((s) => s.doc === doc).map((s) => <Slot key={s.lang} s={s} library={library} />)}
          </div>
        </Card>
      ))}
      <Card title={t("Good to know")}>
        <ul className="grid gap-2 text-[14px] text-[var(--muted)] list-disc pl-5">
          <li>{t("PDF only, 20 MB maximum. Files with scripts, attached files or a password are refused: export a plain PDF (“Save as PDF” or “Print to PDF”).")}</li>
          <li>{t("If only one language has a file, visitors of the other language get that one, with its language shown.")}</li>
          <li>{t("Downloads are counted per day without keeping anything about the visitor. Search engines and link previews are not counted.")}</li>
          <li>{t("A replaced PDF stays in the media library: delete it there when you no longer need it.")}</li>
        </ul>
      </Card>
    </>
  );
}
