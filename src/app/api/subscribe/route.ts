import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, hasDb, schema as s } from "@/db";
import { fieldErrors, subscribeSchema } from "@/lib/orderSchema";
import { getSetting, getSiteData } from "@/lib/data";
import { getVisitorPricing, pricingFor } from "@/lib/pricing";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { ownerEmail, sendMail } from "@/lib/mail";
import { notify } from "@/lib/notifications";
import { refreshAdmin } from "@/lib/revalidate";
import { planAmount } from "@/lib/subscriptions";
import { formatMinor } from "@/lib/quote-core";
import { pickLang, sendLogged, varsForOrder } from "@/lib/email-templates";
import { renderTemplate } from "@/lib/email-templates-core";

/**
 * Subscription request from the public site. Nothing is paid here: the request
 * is saved, the owner agrees the start and payment with the client, then
 * activates it in the dashboard. The price is taken from the plan on the
 * server, for the visitor's market (never from the browser).
 */
export async function POST(req: Request) {
  if (!hasDb()) return NextResponse.json({ ok: false, error: "generic" }, { status: 503 });
  const parsed = subscribeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "generic", fields: fieldErrors(parsed.error) }, { status: 400 });
  const v = parsed.data;
  if (v.website) return NextResponse.json({ ok: true });
  if (!(await rateLimit(`subscribe:${await clientIp()}`, 5, 60))) return NextResponse.json({ ok: false, error: "rate" }, { status: 429 });
  const [plan] = await db().select().from(s.plans).where(and(eq(s.plans.id, v.planId), eq(s.plans.active, true)));
  if (!plan) return NextResponse.json({ ok: false, error: "plan" }, { status: 404 });
  const { site, profile } = await getSiteData();
  const visitor = await getVisitorPricing(site.currency);
  const pricing = pricingFor(await getSetting("pricing"), visitor);
  const fx = pricing.visible ? visitor.fx : null;
  const { currency, amount, baseAmount } = planAmount(plan, visitor.market, site.currency, fx?.rate);
  const fr = v.locale === "fr";
  const planName = fr ? plan.nameFr || plan.nameEn : plan.nameEn;
  const [sub] = await db().insert(s.subscriptions).values({
    planId: plan.id, planName, clientName: v.name, clientEmail: v.email, company: v.company, message: v.message, locale: v.locale,
    market: visitor.market, currency, amount, requestsPerMonth: plan.requestsPerMonth,
    fx: fx && currency === "USD" ? { baseCurrency: site.currency, currency, rate: fx.rate, rateDate: fx.rateDate, provider: fx.provider, convertedAt: new Date().toISOString(), baseAmount } : null,
  }).returning();
  const priceText = amount == null ? (fr ? "prix sur devis" : "price on request") : `${formatMinor(amount, currency, fr ? "fr" : "en")} / ${fr ? "mois" : "month"}`;
  await notify({ type: "subscription", href: `/admin/subscriptions/${sub.id}`, data: { name: v.name, plan: `${plan.nameEn} · ${priceText}` } });
  const prefs = await getSetting("notifications");
  if (prefs.email.subscription !== false) {
    await sendMail({
      to: ownerEmail(site, profile), replyTo: v.email,
      subject: `New subscription request · ${plan.nameEn} · ${v.name}`,
      text: `${v.name} <${v.email}>${v.company ? ` · ${v.company}` : ""}\nPlan: ${plan.nameEn} (${priceText})\nLanguage: ${v.locale.toUpperCase()}\n\n${v.message}\n\nActivate it in the dashboard: Subscriptions.`,
    }).catch((e) => console.error("[subscribe] owner email failed", e));
  }
  // automatic confirmation to the client (template "subscription_received", if switched on)
  try {
    const [t] = await db().select().from(s.emailTemplates).where(and(eq(s.emailTemplates.key, "subscription_received"), eq(s.emailTemplates.active, true)));
    if (t && process.env.RESEND_API_KEY) {
      const lang = pickLang(t, v.locale);
      if (lang.subject && lang.body) {
        const base = await varsForOrder({ name: v.name, ref: "", items: [], categoryTitle: "", createdAt: sub.createdAt }, lang.locale);
        const vars = { ...base, plan_name: lang.locale === "fr" ? plan.nameFr || plan.nameEn : plan.nameEn, plan_price: priceText };
        await sendLogged({ to: v.email, subject: renderTemplate(lang.subject, vars), body: renderTemplate(lang.body, vars), locale: lang.locale, kind: "subscription", templateId: t.id, templateName: t.name });
      }
    }
  } catch (e) { console.error("[subscribe] client email failed", e); }
  refreshAdmin();
  return NextResponse.json({ ok: true });
}
