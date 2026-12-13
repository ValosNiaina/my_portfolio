import "server-only";
import { Resend } from "resend";

export type MailResult = { status: "sent" | "failed" | "not_configured"; id?: string; error?: string };

/**
 * Email via Resend. Env: RESEND_API_KEY, MAIL_FROM (a sender on a domain verified in Resend,
 * or "onboarding@resend.dev" for testing, which can only deliver to your own Resend account email).
 */
export type MailAttachment = { filename: string; content: string; contentType?: string }; // content: base64

export async function deliver(opts: { to: string; subject: string; text: string; html?: string; replyTo?: string; attachments?: MailAttachment[] }): Promise<MailResult> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[mail] RESEND_API_KEY not set. Would send to ${opts.to}: ${opts.subject}\n${opts.text}`);
    return { status: "not_configured" };
  }
  try {
    const { data, error } = await new Resend(key).emails.send({
      from: process.env.MAIL_FROM || "Portfolio <onboarding@resend.dev>",
      to: opts.to,
      subject: opts.subject,
      text: opts.text,
      ...(opts.html ? { html: opts.html } : {}),
      replyTo: opts.replyTo,
      ...(opts.attachments?.length ? { attachments: opts.attachments.map((a) => ({ filename: a.filename, content: a.content, contentType: a.contentType })) } : {}),
    });
    if (error) {
      console.error("[mail] failed", error);
      return { status: "failed", error: String(error.message ?? error.name ?? "error").slice(0, 300) };
    }
    return { status: "sent", id: data?.id };
  } catch (e) {
    console.error("[mail] failed", e);
    return { status: "failed", error: String((e as Error).message ?? e).slice(0, 300) };
  }
}

export async function sendMail(opts: { to: string; subject: string; text: string; html?: string; replyTo?: string }) {
  return (await deliver(opts)).status === "sent";
}

export const mailConfigured = () => Boolean(process.env.RESEND_API_KEY);

/** Where owner notifications go: env first, then the dashboard setting, then the profile email. */
export function ownerEmail(site: { orderNotifyEmail: string }, profile: { email: string }) {
  return process.env.ORDER_NOTIFY_EMAIL || site.orderNotifyEmail || profile.email;
}
