import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { timingSafeEqual } from "node:crypto";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { and, asc, eq, like, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { keyed } from "@/lib/reactions/server";
import { formatMinor } from "@/lib/quote-core";
import type { Profile, QuoteSettings } from "@/content/defaults";

export type Quote = typeof s.quotes.$inferSelect;
export type QuoteLine = typeof s.quoteLines.$inferSelect;

/* ── Numbering ─────────────────────────────────────────── */

/** Next number of the year: D-2026-0001, D-2026-0002… (unique constraint backs it up). */
export async function nextNumber(year = new Date().getFullYear()) {
  const prefix = `D-${year}-`;
  const [r] = await db().select({ m: sql<string | null>`max(${s.quotes.number})` }).from(s.quotes).where(like(s.quotes.number, `${prefix}%`));
  const n = r.m ? Number(r.m.slice(prefix.length)) + 1 : 1;
  return `${prefix}${String(n).padStart(4, "0")}`;
}

/* ── Signed client links ───────────────────────────────── */

const b64 = (v: string) => Buffer.from(v).toString("base64url");
const unb64 = (v: string) => Buffer.from(v, "base64url").toString();

/** Link lifetime: until 30 days after the validity date (at least 30 days from now). */
export function linkExpiry(q: Pick<Quote, "validUntil">) {
  const end = new Date(`${q.validUntil}T23:59:59+03:00`).getTime() + 30 * 86400_000;
  return Math.floor(Math.max(end, Date.now() + 30 * 86400_000) / 1000);
}

export async function signQuoteToken(q: Pick<Quote, "id" | "linkVersion" | "validUntil">) {
  const payload = `${q.id}.${q.linkVersion}.${linkExpiry(q)}`;
  return `${b64(payload)}.${await keyed("quote-link:" + payload, 40)}`;
}

/** Returns the quote id if the token is authentic, not expired, and the quote still matches it. */
export async function verifyQuoteToken(token: string): Promise<{ ok: true; quote: Quote } | { ok: false; reason: "invalid" | "expired" | "revoked" }> {
  const [p, sig] = token.split(".");
  if (!p || !sig || sig.length !== 40) return { ok: false, reason: "invalid" };
  let payload: string;
  try { payload = unb64(p); } catch { return { ok: false, reason: "invalid" }; }
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(payload);
  if (!m) return { ok: false, reason: "invalid" };
  const want = Buffer.from(await keyed("quote-link:" + payload, 40));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return { ok: false, reason: "invalid" };
  if (Number(m[3]) * 1000 < Date.now()) return { ok: false, reason: "expired" };
  const [q] = await db().select().from(s.quotes).where(eq(s.quotes.id, Number(m[1])));
  if (!q || q.linkVersion !== Number(m[2]) || q.status === "draft") return { ok: false, reason: "revoked" };
  return { ok: true, quote: q };
}

export async function quoteLines(id: number) {
  return db().select().from(s.quoteLines).where(eq(s.quoteLines.quoteId, id)).orderBy(asc(s.quoteLines.sort), asc(s.quoteLines.id));
}

export async function quoteForOrder(orderId: number) {
  return db().select().from(s.quotes).where(and(eq(s.quotes.orderId, orderId))).orderBy(asc(s.quotes.id));
}

/* ── PDF ───────────────────────────────────────────────── */

const L = {
  en: { quote: "Quote", date: "Date", valid: "Valid until", to: "Prepared for", from: "From", item: "Description", qty: "Qty", unit: "Unit price", disc: "Discount", total: "Total",
    subtotal: "Subtotal", discount: "Discount", grand: "Total", conditions: "Terms", payment: "Payment", page: "Page", ref: "Request" },
  fr: { quote: "Devis", date: "Date", valid: "Valable jusqu'au", to: "Préparé pour", from: "De", item: "Description", qty: "Qté", unit: "Prix unitaire", disc: "Remise", total: "Total",
    subtotal: "Sous-total", discount: "Remise", grand: "Total", conditions: "Conditions", payment: "Paiement", page: "Page", ref: "Demande" },
};

const INK = rgb(0.05, 0.05, 0.047), MUTED = rgb(0.36, 0.35, 0.33), LINE = rgb(0.86, 0.85, 0.81), ACCENT = rgb(0.30, 0.42, 0), LIME = rgb(0.85, 1, 0.25);
let fontBytes: Promise<[Buffer, Buffer, Buffer]> | null = null;
const fonts = () => (fontBytes ??= Promise.all(["inter-tight-400.ttf", "inter-tight-600.ttf", "instrument-serif-italic.ttf"].map((f) => readFile(join(process.cwd(), "assets/fonts", f)))) as Promise<[Buffer, Buffer, Buffer]>);

/** Splits text into lines that fit `width` (keeps the author's line breaks). */
function wrap(text: string, font: PDFFont, size: number, width: number) {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/(\s+)/)) {
      const next = line + word;
      if (font.widthOfTextAtSize(next.trimEnd(), size) <= width || !line.trim()) line = next;
      else { out.push(line.trimEnd()); line = word.trimStart(); }
      // a single very long word: hard-break it
      while (font.widthOfTextAtSize(line, size) > width && line.length > 1) {
        let i = line.length - 1;
        while (i > 1 && font.widthOfTextAtSize(line.slice(0, i), size) > width) i--;
        out.push(line.slice(0, i)); line = line.slice(i);
      }
    }
    out.push(line.trimEnd());
  }
  return out;
}

export async function buildQuotePdf(q: Quote, lines: QuoteLine[], profile: Profile, settings: QuoteSettings) {
  const lang = q.locale === "fr" ? "fr" : "en";
  const t = L[lang];
  const money = (n: number) => formatMinor(n, q.currency, lang).replace(/\u202f/g, "\u00a0");
  const day = (d: string | Date) => new Date(typeof d === "string" ? `${d}T12:00:00+03:00` : d).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { timeZone: "Indian/Antananarivo", day: "numeric", month: "long", year: "numeric" });

  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const [r, b, it] = await fonts();
  const reg = await pdf.embedFont(r, { subset: true });
  const bold = await pdf.embedFont(b, { subset: true });
  const serif = await pdf.embedFont(it, { subset: true });
  pdf.setTitle(`${t.quote} ${q.number}`);
  pdf.setAuthor(profile.artistName);
  pdf.setCreator(profile.artistName);
  pdf.setProducer(profile.artistName);
  pdf.setLanguage(lang === "fr" ? "fr-FR" : "en-GB");

  const W = 595.28, H = 841.89, M = 48, CW = W - 2 * M;
  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;
  const text = (raw: string, x: number, yy: number, o: { font?: PDFFont; size?: number; color?: ReturnType<typeof rgb>; right?: boolean } = {}) => {
    const s = raw.replace(/\u202f/g, "\u00a0").replace(/\t/g, " ");
    const font = o.font ?? reg, size = o.size ?? 9.5;
    const w = font.widthOfTextAtSize(s, size);
    page.drawText(s, { x: o.right ? x - w : x, y: yy, size, font, color: o.color ?? INK });
  };
  const newPage = () => { page = pdf.addPage([W, H]); y = H - M; };
  const need = (h: number) => { if (y - h < M + 30) newPage(); };

  // header
  page.drawRectangle({ x: 0, y: H - 6, width: W, height: 6, color: LIME });
  text(profile.artistName, M, y - 14, { font: bold, size: 18 });
  text(lang === "fr" ? profile.role.fr : profile.role.en, M, y - 30, { color: MUTED });
  text(t.quote, W - M, y - 18, { font: serif, size: 30, right: true, color: ACCENT });
  text(q.number, W - M, y - 34, { font: bold, size: 10, right: true });
  y -= 64;

  // from / to / dates
  const block = (x: number, width: number, title: string, rows: string[]) => {
    text(title.toUpperCase(), x, y, { size: 7.5, color: MUTED });
    let yy = y - 14;
    for (const row of rows.flatMap((r) => wrap(r, reg, 9, width - 12))) { text(row, x, yy, { size: 9 }); yy -= 12.5; }
    return y - yy;
  };
  const issuer = [profile.location, profile.email, ...settings.issuerDetails.split("\n")].map((x) => x.trim()).filter(Boolean);
  const client = [q.clientName, q.clientCompany, q.clientEmail].map((x) => x.trim()).filter(Boolean);
  const colon = lang === "fr" ? "\u00a0: " : ": ";
  const dates = [`${t.date}${colon}${day(q.sentAt ?? q.createdAt)}`, `${t.valid}${colon}${day(q.validUntil)}`];
  const w1 = CW * 0.4, w2 = CW * 0.32, w3 = CW - w1 - w2;
  const hBlocks = Math.max(block(M, w1, t.from, issuer), block(M + w1, w2, t.to, client), block(M + w1 + w2, w3, `${t.quote} ${q.number}`, dates));
  y -= hBlocks + 18;

  if (q.title) { for (const l of wrap(q.title, bold, 15, CW)) { need(22); text(l, M, y, { font: bold, size: 15 }); y -= 20; } y -= 4; }
  if (q.intro) { for (const l of wrap(q.intro, reg, 9.5, CW)) { need(14); text(l, M, y, { color: MUTED }); y -= 13.5; } y -= 10; }

  // table
  // right edges of the number columns
  const cols = { item: M, qty: M + CW * 0.6, unit: M + CW * 0.75, disc: M + CW * 0.85, total: W - M - 6 };
  const itemW = CW * 0.52;
  const head = () => {
    need(30);
    page.drawRectangle({ x: M, y: y - 6, width: CW, height: 20, color: rgb(0.953, 0.945, 0.922) });
    text(t.item, cols.item + 6, y, { font: bold, size: 8.5 });
    text(t.qty, cols.qty, y, { font: bold, size: 8.5, right: true });
    text(t.unit, cols.unit, y, { font: bold, size: 8.5, right: true });
    text(t.disc, cols.disc, y, { font: bold, size: 8.5, right: true });
    text(t.total, cols.total, y, { font: bold, size: 8.5, right: true });
    y -= 26;
  };
  head();
  for (const l of lines) {
    const labelLines = wrap(l.label, bold, 9.5, itemW - 6);
    const detailLines = l.details ? wrap(l.details, reg, 8.5, itemW - 6) : [];
    const content = (labelLines.length - 1) * 13 + detailLines.length * 11.5 + 5; // from the first baseline to the bottom of the text
    if (y - content - 16 < M + 30) { newPage(); head(); }
    const top = y;
    labelLines.forEach((s2, i) => text(s2, cols.item + 6, top - i * 13, { font: bold }));
    detailLines.forEach((s2, i) => text(s2, cols.item + 6, top - (labelLines.length - 1) * 13 - 12 - i * 11.5, { size: 8.5, color: MUTED }));
    text(String(l.quantity), cols.qty, top, { right: true });
    text(money(l.unitPrice), cols.unit, top, { right: true });
    text(l.discountPct ? `−${l.discountPct} %` : "—", cols.disc, top, { right: true, color: l.discountPct ? INK : MUTED });
    text(money(l.total), cols.total, top, { right: true, font: bold });
    const bottom = top - content - 3;
    page.drawLine({ start: { x: M, y: bottom }, end: { x: W - M, y: bottom }, thickness: 0.5, color: LINE });
    y = bottom - 16;
  }

  // totals
  need(90);
  y -= 2;
  const tot = (k: string, v: string, big = false) => {
    text(k, cols.unit, y, { right: true, color: big ? INK : MUTED, font: big ? bold : reg, size: big ? 11 : 9.5 });
    text(v, cols.total, y, { right: true, font: bold, size: big ? 13 : 9.5 });
    y -= big ? 22 : 16;
  };
  if (q.discount) { tot(t.subtotal, money(q.subtotal)); tot(`${t.discount} (${q.discountPct} %)`, `−${money(q.discount)}`); }
  y -= 6;
  page.drawRectangle({ x: M + CW * 0.55, y: y - 9, width: W - M - (M + CW * 0.55), height: 27, color: LIME });
  tot(t.grand, money(q.total), true);
  y -= 16;

  // conditions / payment
  const section = (title: string, body: string) => {
    if (!body.trim()) return;
    const ls = wrap(body.trim(), reg, 9, CW);
    need(30);
    text(title.toUpperCase(), M, y, { size: 7.5, color: MUTED }); y -= 14;
    for (const l of ls) { need(14); text(l, M, y, { size: 9 }); y -= 12.5; }
    y -= 10;
  };
  section(t.conditions, q.conditions);
  section(t.payment, settings.paymentDetails);

  // footer with page numbers
  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    const f = `${profile.artistName} · ${t.quote} ${q.number} · ${t.page} ${i + 1}/${pages.length}`;
    p.drawText(f, { x: M, y: 26, size: 7.5, font: reg, color: MUTED });
  });
  return pdf.save();
}

export const quoteFileName = (q: Pick<Quote, "number" | "locale">) => `${q.locale === "fr" ? "Devis" : "Quote"}-${q.number}.pdf`;
