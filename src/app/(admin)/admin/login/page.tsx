import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { LoginForm } from "./LoginForm";
import { adminT } from "@/lib/admin/i18n-server";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  const t = await adminT();
  return (
    <main className="min-h-screen grid place-items-center p-6">
      <div className="w-full max-w-sm">
        <p className="text-[13px] text-[var(--muted)] mb-2">Valōs Niaina</p>
        <h1 className="text-[32px] font-semibold tracking-[-0.03em] mb-8">{t("Dashboard sign in")}</h1>
        <LoginForm />
        <p className="mt-6 text-[13px] text-[var(--muted)]">
          {t("First time here, or forgot your password?")} <Link href="/admin/setup" className="underline">{t("Set up access")}</Link>
        </p>
      </div>
    </main>
  );
}
