import "server-only";
import { assertSafePdf } from "@/lib/images/pdf-check";
import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rm, stat, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { processImage, UploadError, type UploadFolder } from "@/lib/images/process";
import { db, hasDb, schema } from "@/db";
import { CHUNK_BYTES, MAX_PDF_MB, MAX_UPLOAD_MB, sniff, sniffFile } from "@/lib/images/formats";
import { eq } from "drizzle-orm";

export { UploadError };

/**
 * Image storage.
 *  - STORAGE_DRIVER=s3 (production): any S3-compatible bucket with public read
 *    (Neon Object Storage, Cloudflare R2, Supabase Storage, AWS S3…).
 *  - STORAGE_DRIVER=local (development only): writes to /public/uploads.
 *
 * Every upload goes through processImage() (src/lib/images/process.ts): the web
 * version is stored as <folder>/<yyyy-mm>/<uuid>.webp (or .svg), and for HEIC
 * and TIFF the untouched original is kept next to it as <uuid>.original.<ext>.
 */

/**
 * S3-compatible storage. Reads the S3_* variables, or falls back to the AWS_*
 * names that Neon Object Storage adds through the Vercel integration.
 * Bucket defaults to "portfolio"; public URL defaults to <endpoint>/<bucket>
 * (Neon serves public_read buckets path-style).
 */
const env = {
  endpoint: () => process.env.S3_ENDPOINT || process.env.AWS_ENDPOINT_URL_S3,
  region: () => process.env.S3_REGION || process.env.AWS_REGION || "auto",
  key: () => process.env.S3_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID || "",
  secret: () => process.env.S3_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY || "",
  bucket: () => process.env.S3_BUCKET || (process.env.AWS_ENDPOINT_URL_S3 ? "portfolio" : ""),
  base: () => process.env.S3_PUBLIC_BASE_URL
    || (process.env.AWS_ENDPOINT_URL_S3 ? `${process.env.AWS_ENDPOINT_URL_S3.replace(/\/$/, "")}/${env.bucket()}` : ""),
};

let s3: S3Client | null = null;
function client() {
  if (!s3) {
    s3 = new S3Client({
      endpoint: env.endpoint(),
      region: env.region(),
      forcePathStyle: true,
      credentials: { accessKeyId: env.key(), secretAccessKey: env.secret() },
    });
  }
  return s3;
}

const driver = () => (process.env.STORAGE_DRIVER === "local" ? "local" : "s3");
const localPath = (key: string) => path.join(process.cwd(), "public", "uploads", key);
const ORIGINAL_EXTS = ["heic", "tiff"];

function assertS3() {
  if (!env.bucket() || !env.base() || !env.key()) throw new UploadError("Image storage is not configured (connect Neon Object Storage, or set S3_BUCKET / S3_PUBLIC_BASE_URL).");
}

async function put(key: string, data: Buffer, contentType: string, extra: { disposition?: string } = {}) {
  if (driver() === "local") {
    await mkdir(path.dirname(localPath(key)), { recursive: true });
    await writeFile(localPath(key), data);
    return `/uploads/${key}`;
  }
  assertS3();
  await client().send(new PutObjectCommand({
    Bucket: env.bucket(), Key: key, Body: data, ContentType: contentType,
    CacheControl: "public, max-age=31536000, immutable",
    ...(extra.disposition ? { ContentDisposition: extra.disposition } : {}),
  }));
  return `${env.base().replace(/\/$/, "")}/${key}`;
}

/** Validate, convert and store one image. */
export async function saveUpload(buf: Buffer, folder: UploadFolder, originalName = "") {
  const img = await processImage(buf, folder);
  const base = `${folder}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}`;
  const key = `${base}.${img.ext}`;
  const url = await put(key, img.data, img.contentType);
  if (img.original) {
    // never shown on the site; kept so nothing of the original photo is lost
    const safeName = (originalName.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "_").slice(0, 60) || "original") + "." + img.original.ext;
    await put(`${base}.original.${img.original.ext}`, img.original.data, img.original.contentType, { disposition: `attachment; filename="${safeName}"` })
      .catch((e) => console.warn("[storage] original not kept", e));
  }
  if (folder !== "client") await recordMedia({ key, url, kind: "image", mime: img.contentType, bytes: img.data.length, width: img.width, height: img.height, name: originalName, folder });
  return {
    url, key, width: img.width, height: img.height,
    format: img.format, stored: img.ext, animated: img.animated, converted: img.converted, keptOriginal: !!img.original, bytes: img.data.length,
  };
}

/** Catalogue entry in the media library (never blocks an upload). */
async function recordMedia(m: typeof schema.media.$inferInsert) {
  if (!hasDb()) return;
  try {
    await db().insert(schema.media).values({ ...m, name: (m.name ?? "").slice(0, 200) }).onConflictDoNothing();
  } catch (e) {
    console.warn("[storage] media not recorded", m.key, e);
  }
}

/** Media library upload: images go through the image pipeline; PDFs and MP4/WebM videos are stored as they are. */
export async function saveMedia(buf: Buffer, folder: UploadFolder, originalName = "") {
  if (folder !== "library" && folder !== "downloads" && folder !== "client") return saveUpload(buf, folder, originalName);
  const head = buf.subarray(0, 4096);
  const file = sniffFile(head);
  if (folder === "downloads" && file?.kind !== "pdf") throw new UploadError("Only PDF files are accepted here.");
  if (!file) {
    const img = sniff(head);
    if (img && "format" in img) return saveUpload(buf, folder, originalName);
    throw new UploadError("This file type is not supported. Use an image, a PDF, or an MP4 / WebM video.");
  }
  if (file.kind === "pdf" && buf.length > MAX_PDF_MB * 1024 * 1024) throw new UploadError(`PDF files are limited to ${MAX_PDF_MB} MB.`);
  if (buf.length > MAX_UPLOAD_MB * 1024 * 1024) throw new UploadError(`The file is larger than ${MAX_UPLOAD_MB} MB. Put long videos on YouTube or Vimeo.`);
  if (file.kind === "pdf") await assertSafePdf(buf);
  const key = `${folder}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${file.ext}`;
  const safeName = (originalName.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "_").slice(0, 60) || "file") + "." + file.ext;
  // CV / portfolio files are offered as downloads; library files open in the browser
  const url = await put(key, buf, file.mime, { disposition: `${folder === "downloads" ? "attachment" : "inline"}; filename="${safeName}"` });
  // client deliverables are private to their review page: never listed in the media library
  if (folder !== "client") await recordMedia({ key, url, kind: file.kind, mime: file.mime, bytes: buf.length, name: originalName, folder });
  return { url, key, width: 0, height: 0, format: file.ext, stored: file.ext, animated: false, converted: false, keptOriginal: false, bytes: buf.length };
}

const protectedKey = (key: string | null | undefined): key is null | undefined =>
  !key || key.includes("..") || key.startsWith("samples/") || key.startsWith("static/") || key.startsWith("/");

/**
 * Called when an image is removed or replaced in the dashboard. The file is
 * only put in the trash: it is really deleted 30 days later by purgeTrash()
 * (src/lib/backup.ts), so restoring a recent backup still finds its images.
 */
export async function deleteImage(key: string | null | undefined) {
  // sample images ship with the site (public/samples) and are never deleted
  if (protectedKey(key)) return;
  if (!hasDb()) return purgeImage(key);
  try {
    await db().insert(schema.fileTrash).values({ key }).onConflictDoUpdate({ target: schema.fileTrash.key, set: { deletedAt: new Date() } });
  } catch (e) {
    console.warn("[storage] could not move to trash", key, e);
  }
}

/** Really delete an image and its kept original (HEIC/TIFF). */
export async function purgeImage(key: string | null | undefined) {
  if (protectedKey(key)) return;
  const base = key.replace(/\.(webp|svg|png|jpe?g|gif|avif|pdf|mp4|webm)$/i, "");
  const keys = [key, ...ORIGINAL_EXTS.map((e) => `${base}.original.${e}`)];
  try {
    if (driver() === "local") await Promise.all(keys.map((k) => unlink(localPath(k)).catch(() => {})));
    // one call per key: not every S3-compatible service accepts batch deletes
    else await Promise.all(keys.map((Key) => client().send(new DeleteObjectCommand({ Bucket: env.bucket(), Key }))));
    if (hasDb()) await db().delete(schema.media).where(eq(schema.media.key, key)).catch(() => {});
  } catch (e) {
    console.warn("[storage] delete failed", key, e);
  }
}

/* ── Large files: uploaded in pieces, then assembled here ─────────────── */

const MAX_PARTS = Math.ceil((MAX_UPLOAD_MB * 1024 * 1024) / CHUNK_BYTES) + 1;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const tmpDir = (id: string) => path.join(os.tmpdir(), "vn-upload", id);
const partKey = (id: string, i: number) => `incoming/${id}/${String(i).padStart(4, "0")}`;

function checkPart(id: string, index: number) {
  if (!UUID.test(id)) throw new UploadError("Invalid upload.");
  if (!Number.isInteger(index) || index < 0 || index >= MAX_PARTS) throw new UploadError(`The file is larger than ${MAX_UPLOAD_MB} MB.`);
}

export async function savePart(id: string, index: number, data: Buffer) {
  checkPart(id, index);
  if (data.length === 0 || data.length > CHUNK_BYTES) throw new UploadError("Invalid upload piece.");
  if (driver() === "local") {
    await mkdir(tmpDir(id), { recursive: true });
    await writeFile(path.join(tmpDir(id), String(index)), data);
    return;
  }
  assertS3();
  await client().send(new PutObjectCommand({ Bucket: env.bucket(), Key: partKey(id, index), Body: data, ContentType: "application/octet-stream", CacheControl: "no-store" }));
}

async function readPart(id: string, i: number): Promise<Buffer> {
  if (driver() === "local") return readFile(path.join(tmpDir(id), String(i)));
  const r = await client().send(new GetObjectCommand({ Bucket: env.bucket(), Key: partKey(id, i) }));
  return Buffer.from(await r.Body!.transformToByteArray());
}

async function dropParts(id: string, parts: number) {
  if (driver() === "local") { await rm(tmpDir(id), { recursive: true, force: true }); return; }
  await Promise.all(Array.from({ length: parts }, (_, i) =>
    client().send(new DeleteObjectCommand({ Bucket: env.bucket(), Key: partKey(id, i) })).catch(() => {})));
}

/** Pieces of uploads that were never finished are removed after a day. */
async function sweepAbandoned() {
  const dayAgo = Date.now() - 24 * 3600 * 1000;
  try {
    if (driver() === "local") {
      const root = path.join(os.tmpdir(), "vn-upload");
      for (const d of await readdir(root).catch(() => [])) {
        if ((await stat(path.join(root, d))).mtimeMs < dayAgo) await rm(path.join(root, d), { recursive: true, force: true });
      }
      return;
    }
    const list = await client().send(new ListObjectsV2Command({ Bucket: env.bucket(), Prefix: "incoming/", MaxKeys: 500 }));
    const old = (list.Contents ?? []).filter((o) => o.Key && o.LastModified && o.LastModified.getTime() < dayAgo).map((o) => o.Key!);
    await Promise.all(old.slice(0, 100).map((Key) => client().send(new DeleteObjectCommand({ Bucket: env.bucket(), Key })).catch(() => {})));
  } catch (e) {
    console.warn("[storage] sweep failed", e);
  }
}

export async function completeParts(id: string, parts: number, size: number, folder: UploadFolder, name: string) {
  checkPart(id, Math.max(0, parts - 1));
  if (parts < 1 || size < 1 || size > MAX_UPLOAD_MB * 1024 * 1024) throw new UploadError(`The file is larger than ${MAX_UPLOAD_MB} MB.`);
  try {
    let pieces: Buffer[];
    try {
      pieces = await Promise.all(Array.from({ length: parts }, (_, i) => readPart(id, i)));
    } catch {
      throw new UploadError("Part of the file did not arrive. Please try again.");
    }
    const buf = Buffer.concat(pieces);
    if (buf.length !== size) throw new UploadError("The file did not arrive complete. Please try again.");
    return await saveMedia(buf, folder, name);
  } finally {
    await dropParts(id, parts);
    void sweepAbandoned();
  }
}

/* ── Media library helpers ───────────────────────────── */

/** Public address of a stored key (same rule as at upload time). */
export const publicUrl = (key: string) => (driver() === "local" ? `/uploads/${key}` : `${env.base().replace(/\/$/, "")}/${key}`);

/** Every file in storage (web versions only: no kept originals, no pieces of unfinished uploads). */
export async function listStoredKeys(): Promise<{ key: string; bytes: number }[]> {
  const keep = (k: string) => !k.startsWith("incoming/") && !k.startsWith("client/") && !k.includes(".original.") && /\.(webp|svg|png|jpe?g|gif|avif|pdf|mp4|webm)$/i.test(k);
  if (driver() === "local") {
    const root = path.join(process.cwd(), "public", "uploads");
    const out: { key: string; bytes: number }[] = [];
    const walk = async (dir: string) => {
      for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) await walk(full);
        else { const key = path.relative(root, full).split(path.sep).join("/"); if (keep(key)) out.push({ key, bytes: (await stat(full)).size }); }
      }
    };
    await walk(root);
    return out;
  }
  if (!env.bucket() || !env.key()) return [];
  const out: { key: string; bytes: number }[] = [];
  let token: string | undefined;
  for (let page = 0; page < 20; page++) {
    const r = await client().send(new ListObjectsV2Command({ Bucket: env.bucket(), MaxKeys: 1000, ContinuationToken: token }));
    for (const o of r.Contents ?? []) if (o.Key && keep(o.Key)) out.push({ key: o.Key, bytes: o.Size ?? 0 });
    if (!r.IsTruncated) break;
    token = r.NextContinuationToken;
  }
  return out;
}

/** Bytes of a stored file (used to read image sizes during the first inventory). */
/** Size of a stored file, or null when it does not exist. */
export async function statStored(key: string): Promise<number | null> {
  if (key.includes("..") || key.startsWith("/")) return null;
  try {
    if (driver() === "local") return (await stat(localPath(key))).size;
    const r = await client().send(new HeadObjectCommand({ Bucket: env.bucket(), Key: key }));
    return r.ContentLength ?? 0;
  } catch {
    return null;
  }
}

export async function readStored(key: string): Promise<Buffer | null> {
  try {
    if (driver() === "local") return await readFile(localPath(key));
    const r = await client().send(new GetObjectCommand({ Bucket: env.bucket(), Key: key }));
    return Buffer.from(await r.Body!.transformToByteArray());
  } catch {
    return null;
  }
}
