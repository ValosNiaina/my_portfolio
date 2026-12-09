import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  return (
    <main className="min-h-screen grid place-items-center p-6">
      <div className="w-full max-w-sm">
        <p className="text-[13px] text-[var(--muted)] mb-2">Valōs Niaina</p>
        <h1 className="text-[32px] font-semibold tracking-[-0.03em] mb-8">Dashboard sign in</h1>
        <LoginForm />
      </div>
    </main>
  );
}
