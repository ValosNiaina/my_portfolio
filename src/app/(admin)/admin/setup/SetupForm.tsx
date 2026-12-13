"use client";
import { useActionState } from "react";
import { setupAction } from "@/lib/admin/auth-actions";
import { Field, Input, useT } from "@/components/admin/ui";

export function SetupForm() {
  const [state, action, pending] = useActionState(setupAction, null);
  const t = useT();
  return (
    <form action={action} className="grid gap-5">
      <Field label="Setup code" hint="The ADMIN_SETUP_TOKEN value from your hosting settings."><Input name="code" type="password" autoComplete="off" required autoFocus /></Field>
      <Field label="Email"><Input name="email" type="email" autoComplete="username" required defaultValue={state?.email ?? ""} key={state?.email ?? ""} /></Field>
      <Field label="New password" hint="At least 12 characters."><Input name="password" type="password" autoComplete="new-password" required minLength={12} /></Field>
      <Field label="Repeat password"><Input name="confirm" type="password" autoComplete="new-password" required minLength={12} /></Field>
      {state?.error && <p role="alert" className="text-[14px] text-[var(--danger-text)]">{t(state.error)}</p>}
      <button disabled={pending} className="h-11 rounded-lg bg-[var(--accent-strong)] text-[var(--on-accent)] font-semibold disabled:opacity-60">
        {pending ? t("Saving…") : t("Save and sign in")}
      </button>
    </form>
  );
}
