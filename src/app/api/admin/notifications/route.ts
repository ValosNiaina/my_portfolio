import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/auth";
import { notificationSummary } from "@/lib/notifications";

export const dynamic = "force-dynamic";

/** Private: unread count + latest notifications, polled by the bell in the dashboard. */
export async function GET() {
  if (!(await getAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await notificationSummary(), { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("[notifications] summary failed", e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
