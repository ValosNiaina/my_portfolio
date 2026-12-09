import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";

/**
 * Image storage.
 *  - STORAGE_DRIVER=s3 (production): any S3-compatible bucket with public read
 *    (Neon Object Storage, Cloudflare R2, Supabase Storage, AWS S3…).
 *  - STORAGE_DRIVER=local (development only): writes to /public/uploads.
 */
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = new Set(["jpeg", "png", "webp", "gif", "avif", "tiff", "heif"]);

export class UploadError extends Error {}

let s3: S3Client | null = null;
function client() {
  if (!s3) {
    s3 = new S3Client({
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION || "auto",
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
      },
    });
  }
  return s3;
}

const driver = () => (process.env.STORAGE_DRIVER === "local" ? "local" : "s3");

/**
 * Validates an uploaded image by decoding it (not by trusting its name or type),
 * strips metadata, resizes to max 2400px and re-encodes to WebP.
 */
export async function saveImage(file: File, folder: "projects" | "profile" | "testimonials" | "tools", maxSize = 2400) {
  if (!(file instanceof File) || file.size === 0) throw new UploadError("No file received.");
  if (file.size > MAX_BYTES) throw new UploadError("Image is larger than 10 MB.");
  const input = Buffer.from(await file.arrayBuffer());
  let meta;
  try {
    meta = await sharp(input).metadata();
  } catch {
    throw new UploadError("This file is not a supported image.");
  }
  if (!meta.format || !ALLOWED.has(meta.format)) throw new UploadError("Use a JPG, PNG, WebP, GIF or AVIF image.");

  const { data, info } = await sharp(input, { animated: meta.format === "gif" })
    .rotate()
    .resize({ width: maxSize, height: maxSize, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  const key = `${folder}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.webp`;

  if (driver() === "local") {
    const dest = path.join(process.cwd(), "public", "uploads", key);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, data);
    return { key, url: `/uploads/${key}`, width: info.width, height: info.height };
  }

  const bucket = process.env.S3_BUCKET;
  const base = process.env.S3_PUBLIC_BASE_URL;
  if (!bucket || !base) throw new UploadError("Image storage is not configured (S3_BUCKET / S3_PUBLIC_BASE_URL).");
  await client().send(new PutObjectCommand({
    Bucket: bucket, Key: key, Body: data, ContentType: "image/webp", CacheControl: "public, max-age=31536000, immutable",
  }));
  return { key, url: `${base.replace(/\/$/, "")}/${key}`, width: info.width, height: info.height };
}

export async function deleteImage(key: string | null | undefined) {
  // sample images ship with the site (public/samples) and are never deleted
  if (!key || key.includes("..") || key.startsWith("samples/") || key.startsWith("static/")) return;
  try {
    if (driver() === "local") await unlink(path.join(process.cwd(), "public", "uploads", key));
    else await client().send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
  } catch (e) {
    console.warn("[storage] delete failed", key, e);
  }
}
