"use server";
import { cookies } from "next/headers";
import { ADMIN_LANG_COOKIE } from "./i18n";

export async function setAdminLang(lang: "en" | "fr") {
  if (lang !== "en" && lang !== "fr") return;
  (await cookies()).set(ADMIN_LANG_COOKIE, lang, { path: "/admin", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: false });
}
