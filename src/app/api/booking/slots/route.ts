import { NextResponse } from "next/server";
import { hasDb } from "@/db";
import { availableSlots } from "@/lib/booking";

export const dynamic = "force-dynamic";

/** Free call slots (UTC ISO), computed on the server from the opening hours and existing bookings. */
export async function GET() {
  if (!hasDb()) return NextResponse.json({ open: false, slots: [] });
  const r = await availableSlots();
  return NextResponse.json(r, { headers: { "Cache-Control": "no-store" } });
}
