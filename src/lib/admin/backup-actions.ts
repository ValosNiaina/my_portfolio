"use server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createBackup, loadBackup, restoreContent } from "@/lib/backup";
import { auditNote } from "@/lib/audit";
import { refreshAdmin, refreshPublicSite } from "@/lib/revalidate";
import { adminAction, userError } from "./action";

const when = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ") + " UTC";

export const createManualBackup = adminAction(z.object({}), async () => {
  const admin = await requireAdmin();
  const r = await createBackup("manual", admin.email);
  refreshAdmin();
  if (!r.ok) throw userError("The backup failed. Nothing was changed.");
  auditNote({ entityId: r.id, target: `${Math.round(r.size / 1024)} KB` });
  return r.id;
}, { module: "backups", action: "create" });

/** Replace the site content with a backup. A safety backup of the current content is made first. */
export const restoreBackup = adminAction(z.object({
  id: z.number().int().positive(),
  confirm: z.string().trim(),
}), async ({ id, confirm }) => {
  if (!["RESTORE", "RESTAURER"].includes(confirm.toUpperCase())) throw userError("Type the confirmation word exactly to restore.");
  const admin = await requireAdmin();
  const b = await loadBackup(id).catch((e) => { throw userError(e instanceof Error ? e.message : "This backup can't be read."); });
  if (!b) throw userError("This backup no longer exists.");
  const safety = await createBackup("before_restore", admin.email);
  if (!safety.ok) throw userError("The safety copy of the current content failed, so nothing was restored.");
  let res;
  try { res = await restoreContent(b.file); } catch (e) {
    throw userError((e instanceof Error && e.message.startsWith("This backup") ? e.message : "The restore failed and was cancelled. Your content is unchanged."));
  }
  auditNote({ target: `Backup of ${when(b.row.createdAt)} (safety copy #${safety.id})`, changes: [{ field: "images", from: null, to: res.imagesRecovered }] });
  refreshPublicSite();
  refreshAdmin();
  return { safetyId: safety.id };
}, { module: "backups", action: "restore" });
