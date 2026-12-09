import "server-only";
import { Resend } from "resend";

/**
 * Email via Resend. Env: RESEND_API_KEY, MAIL_FROM (a sender on a domain verified in Resend,
 * or "onboarding@resend.dev" for testing, which can only deliver to your own Resend account email).
 */
export async function sendMail(opts: { to: string; subject: string; text: string; replyTo?: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[mail] RESEND_API_KEY not set. Would send to ${opts.to}: ${opts.subject}\n${opts.text}`);
    return false;
  }
  const { error } = await new Resend(key).emails.send({
    from: process.env.MAIL_FROM || "Portfolio <onboarding@resend.dev>",
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    replyTo: opts.replyTo,
  });
  if (error) {
    console.error("[mail] failed", error);
    return false;
  }
  return true;
}

/** Where owner notifications go: env first, then the dashboard setting, then the profile email. */
export function ownerEmail(site: { orderNotifyEmail: string }, profile: { email: string }) {
  return process.env.ORDER_NOTIFY_EMAIL || site.orderNotifyEmail || profile.email;
}
