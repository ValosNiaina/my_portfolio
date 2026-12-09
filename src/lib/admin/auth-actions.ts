"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { changePassword, login, logout, requireAdmin } from "@/lib/auth";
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
