/**
 * Email templates: variables and rendering. Pure (no server imports) so the
 * dashboard preview and the server use exactly the same rules.
 *
 * Templates are plain text. Variables are written {name}; French aliases
 * ({nom}, {référence}…) work too. Unknown {words} are left as they are, so a
 * typo is visible in the preview instead of silently disappearing.
 */

export const VARIABLES = [
  { key: "name", fr: "nom", label: "Client's name" },
  { key: "reference", fr: "référence", label: "Request reference (e.g. VN-…)" },
  { key: "services", fr: "services", label: "Services requested (one per line)" },
  { key: "request_date", fr: "date_demande", label: "Date of the request" },
  { key: "my_name", fr: "mon_nom", label: "Your public name" },
  { key: "my_email", fr: "mon_email", label: "Your email" },
  { key: "website", fr: "site", label: "Your website address" },
  { key: "quote_number", fr: "numéro_devis", label: "Quote number (quote emails only)", quote: true },
  { key: "quote_total", fr: "total_devis", label: "Quote total (quote emails only)", quote: true },
  { key: "quote_link", fr: "lien_devis", label: "Private link to the quote PDF (quote emails only)", quote: true },
  { key: "valid_until", fr: "valable_jusqu_au", label: "Quote validity date (quote emails only)", quote: true },
  { key: "appointment", fr: "rendez_vous", label: "Date and time of the call, in the client's time zone (booking emails only)", booking: true },
  { key: "meeting_info", fr: "infos_appel", label: "How the call happens, from the booking settings (booking emails only)", booking: true },
  { key: "manage_link", fr: "lien_rendez_vous", label: "Private link to see or cancel the call (booking emails only)", booking: true },
  { key: "project_title", fr: "titre_projet", label: "Client project title (review emails only)", review: true },
  { key: "review_link", fr: "lien_validation", label: "Private link to the review page (review emails only)", review: true },
  { key: "plan_name", fr: "formule", label: "Subscription plan (subscription emails only)", subscription: true },
  { key: "plan_price", fr: "prix_formule", label: "Monthly price of the plan (subscription emails only)", subscription: true },
] as const;
export type VarKey = (typeof VARIABLES)[number]["key"];
export type Vars = Record<VarKey, string>;

const ALIAS: Record<string, VarKey> = Object.fromEntries(VARIABLES.flatMap((v) => [[v.key, v.key], [v.fr, v.key], [v.fr.normalize("NFD").replace(/[̀-ͯ]/g, ""), v.key]]));

/** Replace {variables}. Values are inserted as plain text (the HTML version escapes everything afterwards). */
export function renderTemplate(text: string, vars: Vars) {
  return text.replace(/\{\s*([\p{L}_]+)\s*\}/gu, (m, k: string) => {
    const key = ALIAS[k.toLowerCase()];
    return key ? vars[key] : m;
  });
}

/** {words} that are not known variables (shown as a warning in the editor). */
export function unknownVariables(text: string) {
  return [...new Set([...text.matchAll(/\{\s*([\p{L}_]+)\s*\}/gu)].map((m) => m[1]).filter((k) => !ALIAS[k.toLowerCase()]))];
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/**
 * Simple, safe HTML version of a plain-text email: everything escaped, blank
 * lines become paragraphs, single line breaks become <br>, bare https links
 * become links. Nothing from the template or a variable can inject markup.
 */
export function textToHtml(text: string, footer: string) {
  const link = (s: string) => s.replace(/https:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => `<a href="${u}" style="color:#3a5100">${u}</a>`);
  const paras = text.trim().split(/\n{2,}/).map((p) => `<p style="margin:0 0 16px">${link(esc(p)).replace(/\n/g, "<br>")}</p>`).join("");
  return `<!doctype html><html><body style="margin:0;background:#f3f1eb"><div style="max-width:600px;margin:0 auto;padding:32px 24px;font:16px/1.6 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#0d0d0c">${paras}<p style="margin:32px 0 0;padding-top:16px;border-top:1px solid #dcd8ce;font-size:13px;color:#5c5a55">${esc(footer)}</p></div></body></html>`;
}
