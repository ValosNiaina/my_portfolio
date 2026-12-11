import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/auth";
import { hasDb } from "@/db";
import { report, type Bucket } from "@/lib/analytics/report";

export const dynamic = "force-dynamic";

const MAX_DAYS = 400;

/** Private: analytics report for the signed-in admin only. */
export async function GET(req: Request) {
  if (!(await getAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!hasDb()) return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  const q = new URL(req.url).searchParams;
  const from = new Date(q.get("from") ?? "");
  const to = new Date(q.get("to") ?? "");
  const tz = q.get("tz") ?? "UTC";
  const bucket = (q.get("bucket") ?? "day") as Bucket;
  if (isNaN(+from) || isNaN(+to) || to <= from) return NextResponse.json({ error: "Invalid date range." }, { status: 400 });
  if (+to - +from > MAX_DAYS * 86_400_000) return NextResponse.json({ error: `Range is limited to ${MAX_DAYS} days.` }, { status: 400 });
  if (!["hour", "day", "week", "month"].includes(bucket)) return NextResponse.json({ error: "Invalid grouping." }, { status: 400 });
  if (bucket === "hour" && +to - +from > 3 * 86_400_000) return NextResponse.json({ error: "Hourly view is limited to 3 days." }, { status: 400 });
  let zone = "UTC";
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); zone = tz; } catch {}
  try {
    return NextResponse.json(await report(from, to, zone, bucket), { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("[analytics] report failed", e);
    return NextResponse.json({ error: "Could not load analytics. Try again." }, { status: 500 });
  }
}
