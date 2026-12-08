import { NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { site } from "@/content/site";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email(),
  message: z.string().trim().min(10).max(4000),
  website: z.string().max(0).optional().default(""),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Please check the form fields." }, { status: 400 });
  const m = parsed.data;
  if (m.website) return NextResponse.json({ ok: true });
  const text = `New message from ${m.name} <${m.email}>\n\n${m.message}`;
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.log("[contact]", text); return NextResponse.json({ ok: true }); }
  try {
    await new Resend(key).emails.send({
      from: process.env.ORDER_FROM_EMAIL ?? "onboarding@resend.dev",
      to: process.env.ORDER_TO_EMAIL ?? site.email,
      replyTo: m.email,
      subject: `New message — ${m.name}`,
      text,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not send right now. Please email me directly." }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
