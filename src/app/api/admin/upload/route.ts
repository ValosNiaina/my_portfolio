import { NextResponse } from "next/server";
import { saveMedia } from "@/lib/storage";
import { checkLibraryName, checkNameAndType, CHUNK_BYTES } from "@/lib/images/formats";
import { bad, guarded, isFolder } from "@/lib/images/route-guard";

export const maxDuration = 60;

/** Authenticated image upload (files up to 3.5 MB; larger ones use part/ + complete/). */
export async function POST(req: Request) {
  return guarded(req, async () => {
    const form = await req.formData();
    const folder = form.get("folder");
    if (!isFolder(folder)) return bad("Bad folder");
    const file = form.get("file");
    if (!(file instanceof File)) return bad("No file received.");
    const why = folder === "library" || folder === "downloads" || folder === "client" ? checkLibraryName(file.name, file.type) : checkNameAndType(file.name, file.type);
    if (why) return bad(why);
    if (file.size > CHUNK_BYTES) return bad("Invalid upload.");
    const img = await saveMedia(Buffer.from(await file.arrayBuffer()), folder, file.name);
    return NextResponse.json({ ok: true, ...img });
  });
}
