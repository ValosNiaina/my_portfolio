import "server-only";
import sharp, { type Sharp } from "sharp";
import { FORMAT_LABEL, MAX_SVG_MB, MAX_UPLOAD_MB, sniff, type ImageFormat } from "./formats";

export class UploadError extends Error {}

export type UploadFolder = "projects" | "profile" | "testimonials" | "tools" | "brands" | "seo" | "library" | "downloads" | "client";

export type Processed = {
  data: Buffer; contentType: string; ext: "webp" | "svg";
  width: number; height: number;
  format: ImageFormat; animated: boolean; converted: boolean;
  /** kept next to the web version when the conversion loses information (HEIC, TIFF) */
  original?: { data: Buffer; ext: string; contentType: string };
};

/** Largest image accepted, in pixels (decompression-bomb guard). */
const MAX_PIXELS = 120_000_000;
const MAX_SIDE: Record<UploadFolder, number> = { projects: 2400, profile: 1600, testimonials: 1200, tools: 1200, brands: 1200, seo: 2400, library: 2400, downloads: 2400, client: 2400 };

const ORIGINAL_TYPES: Partial<Record<ImageFormat, { ext: string; contentType: string }>> = {
  heic: { ext: "heic", contentType: "image/heic" },
  tiff: { ext: "tiff", contentType: "image/tiff" },
};

/* ── SVG ─────────────────────────────────────────────────── */

/** Undo numeric character references so "&#106;avascript:" can't hide from the checks. */
function decodeRefs(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16) % 0x110000))
    .replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(Number(d) % 0x110000))
    .replace(/&(colon|tab|newline);/gi, (m) => ({ "&colon;": ":", "&tab;": "\t", "&newline;": "\n" })[m.toLowerCase()] ?? m);
}

const SAFE_REF = String.raw`(?:#|data:image\/(?:png|jpe?g|webp|gif|avif);base64,)`;

/**
 * SVG files can carry scripts, event handlers and links to outside resources.
 * Anything of that kind is refused outright (nothing is silently rewritten),
 * comments and metadata are removed, and the result is stored as SVG so it
 * stays sharp at any size. The site only ever shows SVGs through <img>, where
 * browsers never run scripts either.
 */
export function sanitizeSvg(raw: string): string {
  const t = decodeRefs(raw).toLowerCase().replace(/\s+/g, " ");
  const problems: [RegExp, string][] = [
    [/<!doctype|<!entity/, "document type or entity declarations"],
    [/<\s*(script|foreignobject|iframe|embed|object|audio|video|canvas|handler|listener)\b/, "scripts or embedded content"],
    [/\son[a-z-]+\s*=/, "event handlers"],
    [/(javascript|vbscript|livescript)\s*:/, "script links"],
    [/(?<![a-z0-9_-])data:\s*(?!image\/(?:png|jpe?g|webp|gif|avif);base64,)/, "embedded non-image data"],
    [new RegExp(String.raw`(?:xlink:)?href\s*=\s*["']\s*(?!${SAFE_REF})`), "links to outside files"],
    [new RegExp(String.raw`url\(\s*["']?\s*(?!${SAFE_REF})`), "links to outside files"],
    [/@import|@font-face/, "outside style sheets or fonts"],
    [/<\s*(set|animate)\b[^>]*attributename\s*=\s*["']?\s*(xlink:)?href/, "animated links"],
  ];
  for (const [re, what] of problems) if (re.test(t)) throw new UploadError(`This SVG contains ${what}, so it was refused. Export a plain SVG, or use PNG or WebP.`);
  const clean = raw
    .replace(/^﻿/, "")
    .replace(/<\?xml[\s\S]*?\?>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, "")
    .trim();
  if (!/^<svg[\s>]/i.test(clean) || !/<\/svg>\s*$/i.test(clean)) throw new UploadError("This SVG file is damaged or incomplete.");
  return `<?xml version="1.0" encoding="UTF-8"?>\n${clean}\n`;
}

/* ── Decoders for formats the image library can't read ───── */

async function decodeHeic(buf: Buffer) {
  try {
    const { default: decode } = (await import("heic-decode")) as unknown as { default: (o: { buffer: Buffer }) => Promise<{ width: number; height: number; data: Uint8ClampedArray }> };
    const img = await decode({ buffer: buf });
    if (img.width * img.height > MAX_PIXELS) throw new UploadError("This image is too large (more than 120 megapixels).");
    return sharp(Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength), { raw: { width: img.width, height: img.height, channels: 4 } });
  } catch (e) {
    if (e instanceof UploadError) throw e;
    throw new UploadError("This HEIC/HEIF image could not be read. It may be damaged; try exporting it again as JPEG.");
  }
}

type Raw = { width: number; height: number; data: Uint8Array };

async function decodeBmp(buf: Buffer) {
  try {
    const { default: decode } = (await import("decode-bmp")) as unknown as { default: (b: Buffer) => Raw };
    const img = decode(buf);
    return sharp(Buffer.from(img.data), { raw: { width: img.width, height: img.height, channels: 4 } });
  } catch {
    throw new UploadError("This BMP image could not be read. It may be damaged or use a rare BMP variant; try PNG.");
  }
}

async function decodeIco(buf: Buffer) {
  let frames: (Raw & { type: "png" | "bmp" })[];
  try {
    const { default: decode } = (await import("decode-ico")) as unknown as { default: (b: Buffer) => (Raw & { type: "png" | "bmp" })[] };
    frames = decode(buf);
  } catch {
    throw new UploadError("This ICO file could not be read. It may be damaged; try PNG.");
  }
  if (!frames.length) throw new UploadError("This ICO file contains no image.");
  // the largest icon in the file
  const best = frames.reduce((a, f) => (f.width * f.height > a.width * a.height ? f : a));
  // PNG entries hold a whole PNG file; BMP entries are decoded to RGBA pixels
  if (best.type === "png") return sharp(Buffer.from(best.data), { limitInputPixels: MAX_PIXELS, failOn: "error" });
  return sharp(Buffer.from(best.data), { raw: { width: best.width, height: best.height, channels: 4 } });
}

/* ── Main entry ──────────────────────────────────────────── */

/**
 * Checks and converts one uploaded file. Every raster format is decoded fully
 * (so damaged files are refused), turned upright, stripped of metadata such as
 * GPS position, resized if larger than needed and stored as WebP, keeping
 * transparency and GIF/WebP animation. SVGs are checked and kept as SVG.
 */
export async function processImage(buf: Buffer, folder: UploadFolder): Promise<Processed> {
  if (buf.length === 0) throw new UploadError("The file is empty.");
  if (buf.length > MAX_UPLOAD_MB * 1024 * 1024) throw new UploadError(`The file is larger than ${MAX_UPLOAD_MB} MB.`);
  const kind = sniff(buf.subarray(0, 4096));
  if (!kind) throw new UploadError("This file is not a supported image.");
  if ("unsupported" in kind) throw new UploadError(`${kind.unsupported} files are not supported. Export the image as PNG, JPEG or WebP.`);
  const format = kind.format;

  if (format === "svg") {
    if (buf.length > MAX_SVG_MB * 1024 * 1024) throw new UploadError(`SVG files are limited to ${MAX_SVG_MB} MB.`);
    const svg = sanitizeSvg(buf.toString("utf8"));
    let meta;
    try {
      meta = await sharp(Buffer.from(svg), { limitInputPixels: MAX_PIXELS }).metadata();
    } catch {
      throw new UploadError("This SVG file is damaged or cannot be displayed.");
    }
    return { data: Buffer.from(svg), contentType: "image/svg+xml", ext: "svg", width: meta.width ?? 512, height: meta.height ?? 512, format, animated: false, converted: false };
  }

  let img: Sharp;
  let animated = false;
  let lossless = false;
  if (format === "heic") img = await decodeHeic(buf);
  else if (format === "bmp") { img = await decodeBmp(buf); lossless = true; }
  else if (format === "ico") { img = await decodeIco(buf); lossless = true; }
  else {
    let meta;
    try {
      meta = await sharp(buf, { limitInputPixels: MAX_PIXELS }).metadata();
    } catch (e) {
      if (/pixel limit/i.test(String(e))) throw new UploadError("This image is too large (more than 120 megapixels).");
      throw new UploadError(`This ${FORMAT_LABEL[format]} image could not be read. It may be damaged.`);
    }
    animated = (meta.pages ?? 1) > 1 && (format === "gif" || format === "webp" || format === "png");
    lossless = format === "png" || format === "gif" || format === "tiff";
    // multi-page TIFFs: first page only
    img = sharp(buf, { limitInputPixels: MAX_PIXELS, animated, failOn: "error" });
  }

  const max = MAX_SIDE[folder];
  try {
    img = img.rotate();
    // logos: trim empty transparent margins so they line up
    if (folder === "brands" && !animated) {
      const t = await img.clone().trim({ threshold: 1 }).png({ compressionLevel: 0 }).toBuffer({ resolveWithObject: true }).catch(() => null);
      if (t && t.info.width > 4 && t.info.height > 4) img = sharp(t.data);
    }
    img = img.resize(folder === "brands"
      ? { width: 1200, height: 600, fit: "inside", withoutEnlargement: true }
      : { width: max, height: max, fit: "inside", withoutEnlargement: true });
    const pre = await img.clone().metadata().catch(() => null);
    const pixels = (pre?.width ?? 0) * (pre?.height ?? 0);
    const out = await img
      .webp(lossless && !animated && pixels > 0 && pixels <= 1_000_000
        ? { lossless: true, effort: 4 }
        : { quality: 86, alphaQuality: 100, smartSubsample: true, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    const original = ORIGINAL_TYPES[format] ? { data: buf, ...ORIGINAL_TYPES[format]! } : undefined;
    return {
      data: out.data, contentType: "image/webp", ext: "webp",
      width: out.info.width, height: animated && out.info.pageHeight ? out.info.pageHeight : out.info.height,
      format, animated, converted: format !== "webp", original,
    };
  } catch (e) {
    if (e instanceof UploadError) throw e;
    if (/pixel limit/i.test(String(e))) throw new UploadError("This image is too large (more than 120 megapixels).");
    throw new UploadError(`This ${FORMAT_LABEL[format]} image could not be converted. It may be damaged.`);
  }
}
