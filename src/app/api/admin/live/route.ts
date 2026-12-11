import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/auth";
import { hasDb } from "@/db";
import { liveVisitors, eventsFor, leadsByVid } from "@/lib/analytics/activity";

export const dynamic = "force-dynamic";

/** Private: visitors active in the last 5 minutes. */
export async function GET() {
  if (!(await getAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!hasDb()) return NextResponse.json({ error: "Database not configured." }, { status: 503 });
  try {
    const list = await liveVisitors();
    const vids = list.map((v) => v.vid).filter(Boolean) as string[];
    const [events, leads] = await Promise.all([eventsFor(vids, new Date(Date.now() - 12 * 3600_000)), leadsByVid(vids)]);
    return NextResponse.json({ now: new Date().toISOString(), list, events, leads }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("[analytics] live failed", e);
    return NextResponse.json({ error: "Could not load live visitors." }, { status: 500 });
  }
}
