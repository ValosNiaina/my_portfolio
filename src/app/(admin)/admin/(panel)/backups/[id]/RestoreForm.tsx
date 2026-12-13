"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { restoreBackup } from "@/lib/admin/backup-actions";
import { Button, Field, Input, useAction, useLang, useT } from "@/components/admin/ui";

export function RestoreForm({ id }: { id: number }) {
  const t = useT();
  const word = useLang() === "fr" ? "RESTAURER" : "RESTORE";
  const router = useRouter();
  const [v, setV] = useState("");
  const { run, pending } = useAction();
  return (
    <div className="grid gap-4 text-[14px]">
      <p>{t("Restoring replaces ALL current content (projects, services, prices, promotions, brands, testimonials, FAQ, profile, settings, orders and messages) with this backup.")}</p>
      <p className="text-[var(--muted)]">{t("A safety backup of the current content is made first, so you can go back if needed. Your password, the activity log and visitor statistics are not touched.")}</p>
      <Field label={t("Type {w} to confirm", { w: word })}>
        <Input value={v} onChange={(e) => setV(e.target.value)} autoComplete="off" data-testid="restore-confirm" />
      </Field>
      <div>
        <Button variant="danger" disabled={pending || v.trim().toUpperCase() !== word} data-testid="restore-go"
          onClick={() => run(() => restoreBackup({ id, confirm: v }), "Backup restored. A safety copy of the previous content was saved.", (r) => { if (r.ok) router.push("/admin/backups"); })}>
          {pending ? "Restoring…" : "Restore this backup"}
        </Button>
      </div>
    </div>
  );
}
