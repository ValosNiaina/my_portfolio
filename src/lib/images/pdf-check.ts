import "server-only";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFStream, type PDFObject } from "pdf-lib";
import { UploadError } from "./process";

/**
 * Keys and action types that make a PDF do something on its own: run
 * JavaScript, start a program, carry hidden files, send form data, play
 * embedded media, or use XFA forms (which carry scripts too). A CV or a
 * portfolio needs none of them; links (URI) and normal forms stay allowed.
 */
const BAD_KEYS = new Set(["JS", "JavaScript", "Launch", "EmbeddedFile", "EmbeddedFiles", "RichMedia", "RichMediaContent", "XFA", "SubmitForm", "ImportData", "GoToE"]);
const BAD_ACTIONS = new Set(["JavaScript", "Launch", "SubmitForm", "ImportData", "RichMediaExecute", "GoToE", "Rendition"]);

const nameOf = (n: PDFName) => n.decodeText(); // decodes #xx escapes, so /J#61vaScript is caught too

function findActive(obj: PDFObject, seen: Set<PDFObject>): string | null {
  if (seen.has(obj)) return null;
  seen.add(obj);
  if (obj instanceof PDFStream) return findActive(obj.dict, seen);
  if (obj instanceof PDFArray) {
    for (const x of obj.asArray()) { const r = findActive(x, seen); if (r) return r; }
    return null;
  }
  if (obj instanceof PDFDict) {
    for (const [k, v] of obj.entries()) {
      const key = nameOf(k);
      if (BAD_KEYS.has(key)) return key;
      if (key === "S" && v instanceof PDFName && BAD_ACTIONS.has(nameOf(v))) return nameOf(v);
      const r = findActive(v, seen);
      if (r) return r;
    }
  }
  return null;
}

/**
 * Throws an UploadError unless the bytes are a readable, unencrypted PDF with
 * no scripts, launch actions, attached files or embedded media. Every object is
 * checked, including those packed in compressed object streams.
 */
export async function assertSafePdf(buf: Buffer) {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(buf, { updateMetadata: false, throwOnInvalidObject: false });
  } catch (e) {
    if ((e as Error)?.name === "EncryptedPDFError" || /encrypt/i.test(String((e as Error)?.message))) throw new UploadError("This PDF is password-protected. Export it again without a password.");
    throw new UploadError("This PDF could not be read. Export it again from your design or writing app.");
  }
  let pages = 0;
  try { pages = doc.getPageCount(); } catch { throw new UploadError("This PDF could not be read. Export it again from your design or writing app."); }
  if (pages < 1) throw new UploadError("This PDF has no pages.");
  const seen = new Set<PDFObject>();
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    const found = findActive(obj, seen);
    if (found) throw new UploadError("This PDF contains scripts, attached files or interactive media, which are not accepted. Export it again as a plain PDF (for example “Save as PDF” or “Print to PDF”).");
  }
  const trailer = doc.context.trailerInfo;
  for (const o of [trailer.Root, trailer.Info]) if (o && findActive(o, seen)) throw new UploadError("This PDF contains scripts, attached files or interactive media, which are not accepted. Export it again as a plain PDF (for example “Save as PDF” or “Print to PDF”).");
}
