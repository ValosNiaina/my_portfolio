import "server-only";
import { revalidatePath } from "next/cache";

const PAGES = ["", "/work", "/services", "/order", "/contact"];

/** Refresh every public page (both languages) after content changes in the dashboard. */
export function refreshPublicSite() {
  revalidatePath("/", "layout");
  revalidatePath("/[locale]", "layout");
  for (const l of ["en", "fr"]) for (const p of PAGES) revalidatePath(`/${l}${p}`);
  revalidatePath("/[locale]/work/[slug]", "page");
}

/** Refresh the dashboard pages (e.g. after a new order). */
export function refreshAdmin() {
  revalidatePath("/admin", "layout");
}
