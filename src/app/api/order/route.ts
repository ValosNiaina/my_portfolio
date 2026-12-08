import { NextResponse } from "next/server";
import { Resend } from "resend";
import { orderSchema, priceOrder } from "@/lib/order";
import { formatPrice } from "@/content/services";
import { site } from "@/content/site";

/**
 * Order delivery: emails the order to ORDER_TO_EMAIL via Resend and sends the
 * client a confirmation. Set in your host's environment variables:
 *   RESEND_API_KEY, ORDER_TO_EMAIL, ORDER_FROM_EMAIL (a verified Resend sender)
 * Without RESEND_API_KEY the order is only logged (handy for local dev).
 */
export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = orderSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Please check the form fields." }, { status: 400 });
  }
  const o = parsed.data;
  if (o.website) return NextResponse.json({ ok: true }); // bot

  const { items, total } = priceOrder(o.serviceIds);
  if (items.length === 0) {
    return NextResponse.json({ ok: false, error: "Pick at least one service." }, { status: 400 });
  }

  const ref = `ORD-${Date.now().toString(36).toUpperCase()}`;
  const lines = items.map((s) => `• ${s.categoryTitle} — ${s.name}: ${formatPrice(s.price)}`).join("\n");
  const text = `New order ${ref}

From: ${o.name} <${o.email}>${o.company ? `\nCompany: ${o.company}` : ""}
Deadline: ${o.deadline || "—"}
Budget note: ${o.budgetNote || "—"}

Services:
${lines}
Total: ${formatPrice(total)}

Message:
${o.message}`;

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log("[order] RESEND_API_KEY not set, order logged only:\n" + text);
    return NextResponse.json({ ok: true, ref, total });
  }

  const resend = new Resend(key);
  const from = process.env.ORDER_FROM_EMAIL ?? "onboarding@resend.dev";
  const to = process.env.ORDER_TO_EMAIL ?? site.email;
  try {
    await resend.emails.send({ from, to, replyTo: o.email, subject: `New order ${ref} — ${o.name}`, text });
    await resend.emails.send({
      from,
      to: o.email,
      subject: `Your order ${ref} — ${site.name}`,
      text: `Hi ${o.name},\n\nThanks for your order. I'll reply within 48 hours to confirm details.\n\n${lines}\nTotal: ${formatPrice(total)}\n\n— ${site.name}`,
    });
  } catch (e) {
    console.error("[order] email failed", e);
    return NextResponse.json({ ok: false, error: "Could not send right now. Please email me directly." }, { status: 502 });
  }
  return NextResponse.json({ ok: true, ref, total });
}
