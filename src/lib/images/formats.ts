/**
 * Image formats accepted by the dashboard, shared by the browser (early
 * checks) and the server (the checks that count). The real format is always
 * read from the file's first bytes, never from its name.
 */
export type ImageFormat = "jpeg" | "png" | "gif" | "webp" | "avif" | "heic" | "tiff" | "bmp" | "ico" | "svg";

export const FORMAT_LABEL: Record<ImageFormat, string> = {
  jpeg: "JPEG", png: "PNG", gif: "GIF", webp: "WebP", avif: "AVIF", heic: "HEIC/HEIF", tiff: "TIFF", bmp: "BMP", ico: "ICO", svg: "SVG",
};

/** Extensions and MIME types the file picker offers. */
export const EXTENSIONS = [".jpg", ".jpeg", ".jfif", ".png", ".apng", ".gif", ".webp", ".avif", ".heic", ".heif", ".hif", ".tif", ".tiff", ".bmp", ".dib", ".ico", ".cur", ".svg"];
export const ACCEPT = ["image/*", ...EXTENSIONS].join(",");

/** Max size of one uploaded file, in MB (NEXT_PUBLIC_UPLOAD_MAX_MB, default 25). SVGs are capped at 2 MB. */
export const MAX_UPLOAD_MB = Math.max(1, Math.min(200, Number(process.env.NEXT_PUBLIC_UPLOAD_MAX_MB) || 25));
export const MAX_SVG_MB = 2;
/** Files above this go up in pieces (hosting limits one request to 4.5 MB). */
export const CHUNK_BYTES = 3.5 * 1024 * 1024;

/** Formats recognised but not supported, so the message can say what the file is. */
const KNOWN_UNSUPPORTED: [RegExp | ((b: Uint8Array) => boolean), string][] = [
  [(b) => b[0] === 0xff && b[1] === 0x0a, "JPEG XL"],
  [(b) => ascii(b, 4, 8) === "JXL ", "JPEG XL"],
  [(b) => ascii(b, 0, 4) === "8BPS", "Photoshop (PSD)"],
  [(b) => ascii(b, 0, 5) === "%PDF-", "PDF"],
  [(b) => ascii(b, 0, 4) === "%!PS", "PostScript / EPS"],
];

function ascii(b: Uint8Array, from: number, to: number) {
  let s = "";
  for (let i = from; i < Math.min(to, b.length); i++) s += String.fromCharCode(b[i]);
  return s;
}

export type Sniff = { format: ImageFormat } | { unsupported: string } | null;

/** Identify an image from its first bytes (4 KB is plenty). */
export function sniff(b: Uint8Array): Sniff {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { format: "jpeg" };
  if (b[0] === 0x89 && ascii(b, 1, 4) === "PNG" && b[4] === 0x0d && b[5] === 0x0a) return { format: "png" };
  if (ascii(b, 0, 6) === "GIF87a" || ascii(b, 0, 6) === "GIF89a") return { format: "gif" };
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return { format: "webp" };
  if ((b[0] === 0x49 && b[1] === 0x49 && (b[2] === 0x2a || b[2] === 0x2b) && b[3] === 0) ||
      (b[0] === 0x4d && b[1] === 0x4d && b[2] === 0 && (b[3] === 0x2a || b[3] === 0x2b))) return { format: "tiff" };
  if (b[0] === 0x42 && b[1] === 0x4d && b.length > 18) {
    const dib = b[14] | (b[15] << 8) | (b[16] << 16) | (b[17] << 24);
    if ([12, 16, 40, 52, 56, 64, 108, 124].includes(dib)) return { format: "bmp" };
  }
  if (b[0] === 0 && b[1] === 0 && (b[2] === 1 || b[2] === 2) && b[3] === 0 && (b[4] | (b[5] << 8)) > 0) return { format: "ico" };
  if (ascii(b, 4, 8) === "ftyp") {
    const size = (b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3];
    const brands: string[] = [ascii(b, 8, 12)];
    for (let i = 16; i + 4 <= Math.min(size, b.length); i += 4) brands.push(ascii(b, i, i + 4));
    if (brands.some((x) => x === "avif" || x === "avis")) return { format: "avif" };
    if (brands.some((x) => ["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1", "mif2"].includes(x))) return { format: "heic" };
  }
  for (const [test, name] of KNOWN_UNSUPPORTED) if (typeof test === "function" && test(b)) return { unsupported: name };
  // SVG: text whose first element is <svg> (after an optional BOM, XML declaration and comments)
  const head = new TextDecoder("utf-8", { fatal: false }).decode(b.subarray(0, 4096)).replace(/^﻿/, "");
  const stripped = head.replace(/^\s*(<\?xml[\s\S]*?\?>)?\s*(<!--[\s\S]*?-->\s*)*/i, "");
  if (/^<svg[\s>]/i.test(stripped) || /^<!doctype svg/i.test(stripped)) return { format: "svg" };
  return null;
}

const MIME_OK = /^(image\/[\w.+-]+|application\/octet-stream|)$/i;
const BAD_EXT = /\.(html?|xhtml|xml|js|mjs|php\d?|exe|dll|bat|cmd|sh|jar|msi|svgz)$/i;

/** Name and browser-declared type must look like an image; the content decides the format. */
export function checkNameAndType(name: string, type: string): string | null {
  if (BAD_EXT.test(name)) return "This file type is not an image.";
  if (!MIME_OK.test(type) && !(type === "text/xml" && /\.svg$/i.test(name))) return "This file type is not an image.";
  return null;
}

/* ── Media library: documents and short videos (stored as they are) ─── */

export type FileKind = { kind: "pdf"; ext: "pdf"; mime: "application/pdf" } | { kind: "video"; ext: "mp4" | "webm"; mime: "video/mp4" | "video/webm" };
export const MAX_PDF_MB = 20;
export const LIBRARY_ACCEPT = [ACCEPT, "application/pdf", ".pdf", "video/mp4", "video/webm", ".mp4", ".m4v", ".webm"].join(",");

/** PDF, MP4 or WebM from the first bytes (not trusting the name or the browser's type). */
export function sniffFile(b: Uint8Array): FileKind | null {
  if (b.length < 12) return null;
  if (ascii(b, 0, 5) === "%PDF-") return { kind: "pdf", ext: "pdf", mime: "application/pdf" };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { kind: "video", ext: "webm", mime: "video/webm" };
  if (ascii(b, 4, 8) === "ftyp") {
    const brand = ascii(b, 8, 12);
    if (["isom", "iso2", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "M4VP", "dash", "mmp4"].includes(brand)) return { kind: "video", ext: "mp4", mime: "video/mp4" };
  }
  return null;
}

const LIB_MIME_OK = /^(image\/[\w.+-]+|application\/pdf|video\/(mp4|webm|x-m4v)|application\/octet-stream|)$/i;
/** Library uploads: images, PDF, MP4/WebM. The content still decides. */
export function checkLibraryName(name: string, type: string): string | null {
  if (BAD_EXT.test(name)) return "This file type is not supported.";
  if (!LIB_MIME_OK.test(type) && !(type === "text/xml" && /\.svg$/i.test(name))) return "This file type is not supported. Use an image, a PDF, or an MP4 / WebM video.";
  return null;
}
