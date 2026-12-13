import { NextResponse } from "next/server";
import { hasDb } from "@/db";
import { bookingSchema, fieldErrors } from "@/lib/orderSchema";
import { createBooking, formatWhen, sendBookingEmail } from "@/lib/booking";
import { getSetting, getSiteData } from "@/lib/data";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { ownerEmail, sendMail } from "@/lib/mail";
import { notify } from "@/lib/notifications";
import { refreshAdmin } from "@/lib/revalidate";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!hasDb()) return NextResponse.json({ ok: false, error: "generic" }, { status: 503 });
  const parsed = bookingSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "generic", fields: fieldErrors(parsed.error) }, { status: 400 });
  const v = parsed.data;
  if (v.website) return NextResponse.json({ ok: true }); // robot: pretend it worked, store nothing
  if (!(await rateLimit(`booking:${await clientIp()}`, 5, 60))) return NextResponse.json({ ok: false, error: "rate" }, { status: 429 });
  const r = await createBooking(v);
  if (!r.ok) return NextResponse.json({ ok: false, error: r.error }, { status: r.error === "taken" ? 409 : 400 });
  const a = r.appointment;
  await notify({ type: "booking", href: "/admin/booking", data: { name: a.name, when: formatWhen({ ...a, visitorTz: "" }, "en"), at: a.startsAt.toISOString() } });
  const [{ site, profile }, prefs] = await Promise.all([getSiteData(), getSetting("notifications")]);
  if (prefs.email.booking !== false) {
    await sendMail({
      to: ownerEmail(site, profile), replyTo: a.email,
      subject: `New call booking · ${a.name}`,
      text: `${a.name} <${a.email}>\n${formatWhen({ ...a, visitorTz: "" }, "en")}\nVisitor time zone: ${a.visitorTz || "unknown"}\n\n${a.topic}\n\nConfirm or cancel it in the dashboard: Booking.`,
    });
  }
  await sendBookingEmail(a, "booking_received").catch((e) => console.error("[booking] client email failed", e));
  refreshAdmin();
  return NextResponse.json({ ok: true, start: a.startsAt.toISOString(), end: a.endsAt.toISOString() });
}
