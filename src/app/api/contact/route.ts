import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, hasDb, schema as s } from "@/db";
import { contactSchema, fieldErrors } from "@/lib/orderSchema";
import { getSiteData } from "@/lib/data";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { ownerEmail, sendMail } from "@/lib/mail";

/** Contact messages are stored with the orders (category "Contact message") so nothing is lost if email fails. */
export async function POST(req: Request) {
  if (!hasDb()) return NextResponse.json({ ok: false, error: "generic" }, { status: 503 });
  const parsed = contactSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "generic", fields: fieldErrors(parsed.error) }, { status: 400 });
  const m = parsed.data;
  if (m.website) return NextResponse.json({ ok: true });
  if (!(await rateLimit(`contact:${await clientIp()}`, 5, 30))) return NextResponse.json({ ok: false, error: "rate" }, { status: 429 });

  const ref = `MSG-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const [row] = await db().insert(s.orders).values({
    ref, locale: m.locale, name: m.name, email: m.email, categoryTitle: "Contact message", description: m.message,
  }).returning();
  const { site, profile } = await getSiteData();
  const ok = await sendMail({
    to: ownerEmail(site, profile), replyTo: m.email,
    subject: `New message ${ref} · ${m.name}`,
    text: `From: ${m.name} <${m.email}>\nLanguage: ${m.locale.toUpperCase()}\n\n${m.message}`,
  });
  if (ok) await db().update(s.orders).set({ emailSent: true }).where(eq(s.orders.id, row.id));
  return NextResponse.json({ ok: true, ref });
}
