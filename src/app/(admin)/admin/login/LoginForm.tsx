"use client";
import { useActionState } from "react";
import { loginAction } from "@/lib/admin/auth-actions";
import { Field, Input, useT } from "@/components/admin/ui";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  const t = useT();
  return (
    <form action={action} className="grid gap-5">
      <Field label="Email"><Input name="email" type="email" autoComplete="username" required autoFocus defaultValue={state?.email ?? ""} key={state?.email ?? ""} /></Field>
      <Field label="Password"><Input name="password" type="password" autoComplete="current-password" required /></Field>
      {state?.error && <p role="alert" className="text-[14px] text-[var(--danger-text)]">{t(state.error)}</p>}
      <button disabled={pending} className="h-11 rounded-lg bg-[var(--accent-strong)] text-[var(--on-accent)] font-semibold disabled:opacity-60">
        {pending ? t("Signing in…") : t("Sign in")}
      </button>
    </form>
  );
}
