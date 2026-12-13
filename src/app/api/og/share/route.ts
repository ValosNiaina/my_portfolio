import sharp from "sharp";
import { getSetting } from "@/lib/data";

/**
 * The share image chosen in the dashboard, served as a 1200×630 JPEG: uploads
 * are stored as WebP, which some social networks still refuse. Only the URL
 * saved in the settings is ever fetched.
 */
export async function GET(req: Request) {
  const { imageUrl } = await getSetting("seo");
  if (!imageUrl) return new Response("Not found", { status: 404 });
  const src = new URL(imageUrl, req.url);
  if (src.protocol !== "https:" && src.origin !== new URL(req.url).origin) return new Response("Not found", { status: 404 });
  const res = await fetch(src, { cache: "no-store" });
  if (!res.ok) return new Response("Not found", { status: 404 });
  const out = await sharp(Buffer.from(await res.arrayBuffer()), { animated: false })
    .resize(1200, 630, { fit: "cover", position: "attention" })
    .flatten({ background: "#0d0d0c" })
    .jpeg({ quality: 85, mozjpeg: true })
    .toBuffer();
  return new Response(new Uint8Array(out), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
