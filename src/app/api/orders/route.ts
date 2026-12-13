import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { db, hasDb, schema as s } from "@/db";
import { orderSchema, fieldErrors } from "@/lib/orderSchema";
import { getSetting, getSiteData } from "@/lib/data";
import { getPromotions, getVisitorPricing, quoteService } from "@/lib/pricing";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { ownerEmail, sendMail } from "@/lib/mail";
import { formatMoney, waLink } from "@/lib/format";
import { refreshAdmin } from "@/lib/revalidate";
import { notify } from "@/lib/notifications";

export async function POST(req: Request) {
  if (!hasDb()) return NextResponse.json({ ok: false, error: "generic" }, { status: 503 });
  const parsed = orderSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "generic", fields: fieldErrors(parsed.error) }, { status: 400 });
  const o = parsed.data;
  if (o.website) return NextResponse.json({ ok: true, ref: "OK" }); // honeypot: pretend success

  if (!(await rateLimit(`order:${await clientIp()}`, 5, 30))) return NextResponse.json({ ok: false, error: "rate" }, { status: 429 });

  const d = db();
  // Services and prices always come from the database, never from the browser.
  const rows = await d.select().from(s.services).where(inArray(s.services.id, o.serviceIds));
  const items = rows.filter((r) => r.active && r.categoryId === o.categoryId);
  if (!items.length) return NextResponse.json({ ok: false, error: "generic", fields: { serviceIds: "service" } }, { status: 400 });
  const cat = await d.query.serviceCategories.findFirst({ where: (c, { eq }) => eq(c.id, o.categoryId) });

  // Market (cookie choice or the host's country header), visibility and promotions are
  // all decided here; nothing the browser sends about prices or discounts is used.
  const { site, profile, pricing } = await getSiteData();
  const visitor = await getVisitorPricing(site.currency);
  const promos = pricing.visible ? await getPromotions() : [];
  const now = new Date();
  const lines = items.map((r) => {
    if (!pricing.visible) // prices hidden: a quote request, no price recorded
      return { id: r.id, nameEn: r.nameEn, nameFr: r.nameFr, price: null, priceMode: "quote", currency: visitor.currency, originalPrice: null, discountPct: null, promotionId: null, promotionName: null };
    const q = quoteService(r, visitor.market, promos, now);
    return {
      id: r.id, nameEn: r.nameEn, nameFr: r.nameFr, price: q.price, priceMode: q.priceMode, currency: visitor.currency,
      originalPrice: q.originalPrice, discountPct: q.promo?.pct ?? null, promotionId: q.promo?.id ?? null, promotionName: q.promo?.name ?? null,
    };
  });
  const fixed = lines.filter((l) => l.price != null && l.priceMode !== "quote");
  const total = fixed.length ? fixed.reduce((n, l) => n + (l.price ?? 0), 0) : null;
  const ref = `VN-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const [order] = await d.insert(s.orders).values({
    ref, locale: o.locale, name: o.name, email: o.email, phone: o.phone, company: o.company,
    categoryId: o.categoryId, categoryTitle: cat?.titleEn ?? "", items: lines,
    description: o.description, specifications: o.specifications, deadline: o.deadline || null, budget: o.budget, total,
    currency: visitor.currency, market: visitor.market, pricesShown: pricing.visible,
    visitorId: o.visitorId ?? null,
  }).returning();

  const money = (n: number) => formatMoney(n, visitor.currency, "en");
  const text = [
    `New request ${ref}`,
    ``,
    `From: ${o.name} <${o.email}>`,
    o.phone && `Phone/WhatsApp: ${o.phone}${waLink(o.phone) ? `  (${waLink(o.phone)})` : ""}`,
    o.company && `Company: ${o.company}`,
    `Language: ${o.locale.toUpperCase()}`,
    `Prices: ${pricing.visible ? `${visitor.market === "mg" ? "Madagascar" : "International"} (${visitor.currency})` : "hidden on the website (quote request)"}`,
    ``,
    `Category: ${cat?.titleEn ?? "-"}`,
    `Services:`,
    ...lines.map((l) => `  • ${l.nameEn}: ${l.price != null && l.priceMode !== "quote" ? (l.priceMode === "from" ? "from " : "") + money(l.price) + (l.promotionId ? ` (was ${money(l.originalPrice!)}, -${l.discountPct}% "${l.promotionName}")` : "") : "on quote"}`),
    total != null ? `Estimated total: ${money(total)}` : "",
    ``,
    `Deadline: ${o.deadline || "-"}`,
    `Budget: ${o.budget || "-"}`,
    ``,
    `Description:`,
    o.description,
    ``,
    o.specifications && `Specifications:\n${o.specifications}`,
  ].filter((x) => typeof x === "string").join("\n");

  await notify({
    type: "order", orderId: order.id, href: `/admin/orders/${order.id}`,
    data: { ref, name: o.name, total, currency: visitor.currency, category: cat?.titleEn ?? "" },
  });

  const prefs = await getSetting("notifications");
  if (prefs.email.order) {
    const sent = await sendMail({ to: ownerEmail(site, profile), subject: `New request ${ref} · ${o.name}`, text, replyTo: o.email });
    if (sent) await d.update(s.orders).set({ emailSent: true }).where(eq(s.orders.id, order.id));
    else if (process.env.RESEND_API_KEY) await notify({ type: "mail_failed", orderId: order.id, href: `/admin/orders/${order.id}`, data: { ref, name: o.name } });
  }

  // Client confirmation only when a verified sender domain is configured.
  if (process.env.MAIL_CONFIRM_CLIENT === "1") {
    const fr = o.locale === "fr";
    await sendMail({
      to: o.email,
      replyTo: profile.email,
      subject: fr ? `Votre demande ${ref} · ${profile.artistName}` : `Your request ${ref} · ${profile.artistName}`,
      text: fr
        ? `Bonjour ${o.name},\n\nMerci pour votre demande (${ref}). Je vous réponds sous 48 heures.\n\n${lines.map((l) => `• ${l.nameFr}`).join("\n")}\n\n${profile.artistName}`
        : `Hi ${o.name},\n\nThanks for your request (${ref}). I'll reply within 48 hours.\n\n${lines.map((l) => `• ${l.nameEn}`).join("\n")}\n\n${profile.artistName}`,
    });
  }

  refreshAdmin();
  return NextResponse.json({ ok: true, ref });
}
