import Link from "next/link";
import { hasDb } from "@/db";
import { adminExists, setupToken } from "@/lib/auth";
import { SetupForm } from "./SetupForm";
import { adminT } from "@/lib/admin/i18n-server";

export const dynamic = "force-dynamic";

/**
 * Create the dashboard account, or reset a forgotten email/password.
 * Protected by the ADMIN_SETUP_TOKEN code that only the owner can set
 * (Vercel → Settings → Environment Variables).
 */
export default async function SetupPage() {
  const t = await adminT();
  const db = hasDb();
  const enabled = Boolean(setupToken());
  const exists = db ? await adminExists() : false;
  return (
    <main className="min-h-screen grid place-items-center p-6">
      <div className="w-full max-w-sm">
        <p className="text-[13px] text-[var(--muted)] mb-2">Valōs Niaina</p>
        <h1 className="text-[32px] font-semibold tracking-[-0.03em] mb-3">{exists ? t("Reset your access") : t("Create your account")}</h1>
        {!db ? (
          <p className="text-[14px] text-[var(--danger-text)]">{t("The database is not configured yet (DATABASE_URL). Connect Neon to the project first, then redeploy.")}</p>
        ) : !enabled ? (
          <div className="grid gap-3 text-[14px] text-[var(--muted)]">
            <p>{t("Setup is turned off. To turn it on:")}</p>
            <ol className="list-decimal pl-5 grid gap-1">
              <li>{t("In Vercel, open the project → Settings → Environment Variables.")}</li>
              <li>{t("Add")} <code className="text-[var(--ink)]">ADMIN_SETUP_TOKEN</code> {t("with a secret code of at least 16 characters.")}</li>
              <li>{t("Redeploy, then come back to this page.")}</li>
            </ol>
          </div>
        ) : (
          <>
            <p className="text-[14px] text-[var(--muted)] mb-8">
              {exists ? t("Enter the setup code, then the email and new password you want to sign in with.") : t("Enter the setup code, then choose the email and password you will sign in with.")}
            </p>
            <SetupForm />
          </>
        )}
        <p className="mt-8 text-[13px]"><Link href="/admin/login" className="underline text-[var(--muted)]">{t("Back to sign in")}</Link></p>
      </div>
    </main>
  );
}
