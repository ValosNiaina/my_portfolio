import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getSetting, getSiteData } from "@/lib/data";
import { buildIcs, formatWhen, verifyBookingToken, type Appointment } from "@/lib/booking";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { ownerEmail, sendMail } from "@/lib/mail";
import { notify } from "@/lib/notifications";
import { refreshAdmin } from "@/lib/revalidate";

export const dynamic = "force-dynamic";

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const HEAD = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
const shell = (status: number, inner: string, lang = "fr") => new NextResponse(
  `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${lang === "fr" ? "Votre appel" : "Your call"}</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0d0d0c;color:#f1efe9;font:16px/1.6 system-ui,sans-serif;padding:24px"><div style="max-width:480px;width:100%">${inner}</div></body></html>`,
  { status, headers: HEAD },
);
const msg = (status: number, en: string, fr: string) => shell(status, `<p style="font-size:20px;font-weight:600;margin:0 0 8px">${fr}</p><p style="color:#8d8b85;margin:0">${en}</p>`);
const btn = "display:inline-block;margin:8px 8px 0 0;padding:12px 18px;border-radius:999px;font:inherit;font-weight:600;text-decoration:none;cursor:pointer;border:1px solid #3a3935";

function view(a: Appointment, token: string, done?: "cancelled") {
  const fr = a.locale === "fr";
  const T = fr
    ? { title: "Votre appel", pending: "En attente de confirmation", confirmed: "Confirmé", cancelled: "Annulé", done: "Terminé", ics: "Ajouter à mon agenda (.ics)", cancel: "Annuler cet appel", sure: "L'annulation est définitive.", ok: "Votre appel est annulé. Merci de m'avoir prévenu." }
    : { title: "Your call", pending: "Waiting for confirmation", confirmed: "Confirmed", cancelled: "Cancelled", done: "Done", ics: "Add to my calendar (.ics)", cancel: "Cancel this call", sure: "Cancelling can't be undone.", ok: "Your call is cancelled. Thanks for letting me know." };
  const active = (a.status === "pending" || a.status === "confirmed") && a.startsAt.getTime() > Date.now();
  const q = encodeURIComponent(token);
  return shell(200, `
<p style="color:#8d8b85;margin:0 0 4px">${T.title}</p>
<p style="font-size:22px;font-weight:600;margin:0 0 6px" data-when>${esc(formatWhen(a, a.locale))}</p>
<p style="margin:0 0 20px"><span data-status="${a.status}" style="color:${a.status === "cancelled" ? "#f08a7e" : "#D9FF3F"}">${T[a.status as "pending"] ?? a.status}</span></p>
${done ? `<p style="margin:0 0 16px">${T.ok}</p>` : ""}
${active ? `<a style="${btn};color:#f1efe9" href="?t=${q}&amp;ics=1">${T.ics}</a>
<form method="post" action="?t=${q}" style="margin-top:24px"><input type="hidden" name="action" value="cancel"><p style="color:#8d8b85;margin:0">${T.sure}</p><button style="${btn};background:transparent;color:#f08a7e">${T.cancel}</button></form>` : ""}`, a.locale);
}

async function load(req: Request) {
  if (!(await rateLimit(`booking-link:${await clientIp()}`, 60, 10))) return { res: msg(429, "Too many requests. Try again in a few minutes.", "Trop de demandes. Réessayez dans quelques minutes.") };
  const token = (new URL(req.url).searchParams.get("t") ?? "").slice(0, 400);
  const v = await verifyBookingToken(token);
  if (!v.ok) return { res: v.reason === "expired" ? msg(410, "This link has expired.", "Ce lien a expiré.") : msg(404, "This link is not valid.", "Ce lien n'est pas valide.") };
  return { a: v.appointment, token };
}

/** The client's private page for a booked call: details, calendar file, cancel button. */
export async function GET(req: Request) {
  const r = await load(req);
  if (!r.a) return r.res;
  if (new URL(req.url).searchParams.has("ics")) {
    return new NextResponse(await buildIcs(r.a), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="call.ics"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" } });
  }
  return view(r.a, r.token);
}

/** Cancel (a form POST, so link previews and email scanners can't cancel by opening the link). */
export async function POST(req: Request) {
  const r = await load(req);
  if (!r.a) return r.res;
  const form = await req.formData().catch(() => null);
  if (form?.get("action") !== "cancel") return view(r.a, r.token);
  const a = r.a;
  if (!((a.status === "pending" || a.status === "confirmed") && a.startsAt.getTime() > Date.now())) return view(a, r.token);
  const [u] = await db().update(s.appointments).set({ status: "cancelled", cancelledBy: "client", updatedAt: new Date() }).where(eq(s.appointments.id, a.id)).returning();
  await notify({ type: "booking_cancelled", href: "/admin/booking", data: { name: a.name, at: a.startsAt.toISOString() } });
  const [{ site, profile }, prefs] = await Promise.all([getSiteData(), getSetting("notifications")]);
  if (prefs.email.booking !== false) await sendMail({ to: ownerEmail(site, profile), subject: `Call cancelled by ${a.name}`, text: `${a.name} <${a.email}> cancelled the call of ${formatWhen({ ...a, visitorTz: "" }, "en")}.` });
  refreshAdmin();
  return view(u, r.token, "cancelled");
}
