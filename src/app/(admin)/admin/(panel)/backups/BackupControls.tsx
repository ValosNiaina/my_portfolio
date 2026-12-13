"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createManualBackup } from "@/lib/admin/backup-actions";
import { Button, useAction, useT, useToast } from "@/components/admin/ui";

export function BackupControls() {
  const t = useT();
  const toast = useToast();
  const router = useRouter();
  const { run, pending } = useAction();
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const upload = async (f: File) => {
    setBusy(true);
    try {
      const body = new FormData(); body.set("file", f);
      const r = await fetch("/api/admin/backups/upload", { method: "POST", body });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) toast("error", j.error ?? t("The file could not be imported."));
      else { toast("ok", t("Backup file imported. Open it to preview and restore.")); router.push(`/admin/backups/${j.id}`); }
    } finally { setBusy(false); if (file.current) file.current.value = ""; }
  };
  return (
    <div className="grid gap-4">
      <p className="text-[14px] text-[var(--muted)]">{t("Makes a copy of everything right now, for example before a big change.")}</p>
      <div className="flex flex-wrap gap-3">
        <Button disabled={pending} data-testid="backup-now" onClick={() => run(() => createManualBackup({}), "Backup created.")}>{pending ? "Backing up…" : "Back up now"}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => file.current?.click()} data-testid="backup-import">{busy ? "Importing…" : "Import a backup file"}</Button>
        <input ref={file} type="file" accept=".gz,.json,application/gzip,application/json" className="hidden" data-testid="backup-file"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} />
      </div>
    </div>
  );
}
