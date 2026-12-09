import "server-only";
import { revalidatePath } from "next/cache";

/** Refresh every public page (both languages) after content changes in the dashboard. */
export function refreshPublicSite() {
  revalidatePath("/[locale]", "layout");
}

/** Refresh the dashboard pages (e.g. after a new order). */
export function refreshAdmin() {
  revalidatePath("/admin", "layout");
}
