"use client";
import { useActionState } from "react";
import { loginAction } from "@/lib/admin/auth-actions";
import { Field, Input } from "@/components/admin/ui";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="grid gap-5">
      <Field label="Email"><Input name="email" type="email" autoComplete="username" required autoFocus defaultValue={state?.email ?? ""} key={state?.email ?? ""} /></Field>
      <Field label="Password"><Input name="password" type="password" autoComplete="current-password" required /></Field>
      {state?.error && <p role="alert" className="text-[14px] text-[#ff6b3d]">{state.error}</p>}
      <button disabled={pending} className="h-11 rounded-lg bg-[var(--accent)] text-[#0d0d0c] font-semibold disabled:opacity-60">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
