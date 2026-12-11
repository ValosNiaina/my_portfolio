"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { changeEmail, changePassword, login, logout, requireAdmin, setupAdmin } from "@/lib/auth";
import { hasDb } from "@/db";

export async function loginAction(_: unknown, form: FormData) {
  if (!hasDb()) return { error: "The database is not configured (DATABASE_URL)." };
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };
  const r = await login(email, password);
  if (!r.ok) return { error: r.error === "rate" ? "Too many attempts. Try again in 15 minutes." : "Incorrect email or password.", email };
  redirect("/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin/login");
}

const pw = z.object({ current: z.string().min(1), next: z.string().min(12, "At least 12 characters."), confirm: z.string() })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Passwords don't match." });

export async function changePasswordAction(input: z.input<typeof pw>) {
  const admin = await requireAdmin().catch(() => null);
  if (!admin) return { ok: false as const, error: "Please sign in again." };
  const p = pw.safeParse(input);
  if (!p.success) return { ok: false as const, error: p.error.issues[0].message };
  const ok = await changePassword(admin.id, p.data.current, p.data.next);
  return ok ? { ok: true as const, message: "Password changed. Other sessions were signed out." } : { ok: false as const, error: "Current password is incorrect." };
}

const setupSchema = z.object({
  code: z.string().min(1, "Enter the setup code."),
  email: z.string().trim().email("Enter a valid email."),
  password: z.string().min(12, "Password: at least 12 characters."),
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match." });

export async function setupAction(_: unknown, form: FormData) {
  if (!hasDb()) return { error: "The database is not configured (DATABASE_URL)." };
  const email = String(form.get("email") ?? "");
  const p = setupSchema.safeParse({ code: form.get("code") ?? "", email, password: form.get("password") ?? "", confirm: form.get("confirm") ?? "" });
  if (!p.success) return { error: p.error.issues[0].message, email };
  const r = await setupAdmin(p.data.code, p.data.email, p.data.password);
  if (!r.ok) {
    const msg = r.error === "disabled" ? "Setup is turned off. Add ADMIN_SETUP_TOKEN in the hosting settings first."
      : r.error === "rate" ? "Too many attempts. Try again in 15 minutes." : "The setup code is incorrect.";
    return { error: msg, email };
  }
  redirect("/admin");
}

const emailSchema = z.object({ current: z.string().min(1, "Enter your current password."), email: z.string().trim().email("Enter a valid email.") });

export async function changeEmailAction(input: z.input<typeof emailSchema>) {
  const admin = await requireAdmin().catch(() => null);
  if (!admin) return { ok: false as const, error: "Please sign in again." };
  const p = emailSchema.safeParse(input);
  if (!p.success) return { ok: false as const, error: p.error.issues[0].message };
  const r = await changeEmail(admin.id, p.data.current, p.data.email);
  if (r === "password") return { ok: false as const, error: "Current password is incorrect." };
  if (r === "taken") return { ok: false as const, error: "This email is already used." };
  return { ok: true as const, message: "Sign-in email changed." };
}
