"use client";
import { useState } from "react";
import type { NotificationSettings, SiteSettings, Socials } from "@/content/defaults";
import { saveNotificationSettings } from "@/lib/admin/notification-actions";
import { saveSite, saveSocials } from "@/lib/admin/settings-actions";
import { changeEmailAction, changePasswordAction } from "@/lib/admin/auth-actions";
import { Button, Card, Field, Input, Select, Toggle, useAction, useT } from "@/components/admin/ui";

export function SocialsForm({ initial }: { initial: Socials }) {
  const [v, setV] = useState(initial);
  const { run, pending, fields } = useAction();
  return (
    <Card title="Social links">
      <div className="grid gap-5">
        <Field label="Upwork profile URL" error={fields.upwork} hint="Empty = hidden on the site."><Input value={v.upwork} placeholder="https://www.upwork.com/freelancers/…" onChange={(e) => setV({ ...v, upwork: e.target.value })} /></Field>
        <Field label="LinkedIn profile URL" error={fields.linkedin} hint="Empty = hidden on the site."><Input value={v.linkedin} placeholder="https://www.linkedin.com/in/…" onChange={(e) => setV({ ...v, linkedin: e.target.value })} /></Field>
        <Field label="WhatsApp number" error={fields.whatsapp} hint="International format. Used for the WhatsApp links and order follow-up."><Input value={v.whatsapp} placeholder="+261 …" onChange={(e) => setV({ ...v, whatsapp: e.target.value })} /></Field>
        <div><Button disabled={pending} onClick={() => run(() => saveSocials(v), "Links saved.")}>{pending ? "Saving…" : "Save links"}</Button></div>
      </div>
    </Card>
  );
}

export function SiteForm({ initial, emailConfigured }: { initial: SiteSettings; emailConfigured: boolean }) {
  const [v, setV] = useState(initial);
  const { run, pending, fields } = useAction();
  const t = useT();
  return (
    <Card title="Website">
      <div className="grid gap-5">
        <Field label="Order notification email" error={fields.orderNotifyEmail} hint="Where new orders are emailed. Empty = your profile email.">
          <Input type="email" value={v.orderNotifyEmail} onChange={(e) => setV({ ...v, orderNotifyEmail: e.target.value })} />
        </Field>
        <p className={`text-[13px] ${emailConfigured ? "text-[var(--muted)]" : "text-[var(--danger-text)]"}`}>
          {emailConfigured ? t("Email sending is configured.") : t("Email sending is not configured yet (RESEND_API_KEY). Orders are still saved here.")}
        </p>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Currency" error={fields.currency} hint="EUR, USD, MGA…"><Input value={v.currency} maxLength={3} onChange={(e) => setV({ ...v, currency: e.target.value.toUpperCase() })} /></Field>
          <Field label="Default theme for new visitors">
            <Select value={v.defaultTheme} onChange={(e) => setV({ ...v, defaultTheme: e.target.value as "dark" | "light" })}>
              <option value="dark">{t("Dark")}</option><option value="light">{t("Light")}</option>
            </Select>
          </Field>
        </div>
        <Field label="Site URL" error={fields.siteUrl} hint="Used for links shared on social media and search engines."><Input value={v.siteUrl} onChange={(e) => setV({ ...v, siteUrl: e.target.value })} /></Field>
        <div><Button disabled={pending} onClick={() => run(() => saveSite(v), "Settings saved.")}>{pending ? "Saving…" : "Save settings"}</Button></div>
      </div>
    </Card>
  );
}

export function PasswordForm() {
  const [v, setV] = useState({ current: "", next: "", confirm: "" });
  const { run, pending } = useAction();
  return (
    <Card title="Change password">
      <div className="grid gap-5">
        <Field label="Current password"><Input type="password" autoComplete="current-password" value={v.current} onChange={(e) => setV({ ...v, current: e.target.value })} /></Field>
        <Field label="New password" hint="At least 12 characters."><Input type="password" autoComplete="new-password" value={v.next} onChange={(e) => setV({ ...v, next: e.target.value })} /></Field>
        <Field label="Repeat new password"><Input type="password" autoComplete="new-password" value={v.confirm} onChange={(e) => setV({ ...v, confirm: e.target.value })} /></Field>
        <div><Button disabled={pending} onClick={() => run(() => changePasswordAction(v), "", (r) => { if (r.ok) setV({ current: "", next: "", confirm: "" }); })}>{pending ? "Saving…" : "Change password"}</Button></div>
      </div>
    </Card>
  );
}

export function EmailForm({ email }: { email: string }) {
  const [v, setV] = useState({ email, current: "" });
  const { run, pending } = useAction();
  return (
    <Card title="Sign-in email">
      <div className="grid gap-5">
        <Field label="Email"><Input type="email" autoComplete="username" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
        <Field label="Current password"><Input type="password" autoComplete="current-password" value={v.current} onChange={(e) => setV({ ...v, current: e.target.value })} /></Field>
        <div><Button disabled={pending} onClick={() => run(() => changeEmailAction(v), "", (r) => { if (r.ok) setV({ ...v, current: "" }); })}>{pending ? "Saving…" : "Change email"}</Button></div>
      </div>
    </Card>
  );
}

export function NotificationsForm({ initial, emailConfigured }: { initial: NotificationSettings; emailConfigured: boolean }) {
  const [v, setV] = useState(initial);
  const { run, pending } = useAction();
  const t = useT();
  return (
    <div id="notifications" className="scroll-mt-24">
      <Card title="Notifications">
        <div className="grid gap-5" data-testid="notif-settings">
          <p className="text-[14px] text-[var(--muted)]">{t("Every new order and message always appears in the dashboard (bell at the top). Choose which ones are also sent to you by email.")}</p>
          <Toggle checked={v.email.order} onChange={(order) => setV({ email: { ...v.email, order } })} label="Email me for each new order" />
          <Toggle checked={v.email.message} onChange={(message) => setV({ email: { ...v.email, message } })} label="Email me for each new contact message" />
          <Toggle checked={v.email.booking !== false} onChange={(booking) => setV({ email: { ...v.email, booking } })} label="Email me for each new call booking" />
          <Toggle checked={v.email.client !== false} onChange={(client) => setV({ email: { ...v.email, client } })} label="Email me when a client comments, approves or asks for changes" />
          <Toggle checked={v.email.subscription !== false} onChange={(subscription) => setV({ email: { ...v.email, subscription } })} label="Email me for each new subscription request" />
          {!emailConfigured && <p className="text-[13px] text-[var(--danger-text)]">{t("Email sending is not configured yet (RESEND_API_KEY). Notifications still appear in the dashboard.")}</p>}
          <div><Button disabled={pending} onClick={() => run(() => saveNotificationSettings(v), "Settings saved.")}>{pending ? "Saving…" : "Save notifications"}</Button></div>
        </div>
      </Card>
    </div>
  );
}
