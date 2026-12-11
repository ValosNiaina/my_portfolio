import "server-only";
import { cookies, headers } from "next/headers";
import { ADMIN_LANG_COOKIE, makeT, type AdminLang } from "./i18n";

/** Saved choice, otherwise the browser language. */
export async function getAdminLang(): Promise<AdminLang> {
  const c = (await cookies()).get(ADMIN_LANG_COOKIE)?.value;
  if (c === "fr" || c === "en") return c;
  const al = (await headers()).get("accept-language") ?? "";
  return /^fr\b/i.test(al.trim()) ? "fr" : "en";
}
export async function adminT() { return makeT(await getAdminLang()); }
