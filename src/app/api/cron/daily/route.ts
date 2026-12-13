import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { hasDb } from "@/db";
import { dailyJob } from "@/lib/backup";
import { logActivity } from "@/lib/audit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Called once a day by Vercel Cron (vercel.json) with "Authorization: Bearer <CRON_SECRET>". */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (secret.length < 16 || got.length !== want.length || !timingSafeEqual(got, want))
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!hasDb()) return NextResponse.json({ error: "no database" }, { status: 503 });
  const r = await dailyJob("automatic", { cron: true });
  if (r.backup) await logActivity({ actor: "automatic", module: "backups", action: r.backup.ok ? "auto_backup" : "backup_failed", target: r.backup.ok ? `${Math.round(r.backup.size / 1024)} KB` : r.backup.error.slice(0, 150) });
  return NextResponse.json({ ok: true, backup: r.backup?.ok ?? "skipped", purged: r.purged });
}
