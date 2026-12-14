import { NextResponse } from "next/server";
import { z } from "zod";
import { completeParts } from "@/lib/storage";
import { checkLibraryName, checkNameAndType } from "@/lib/images/formats";
import { bad, FOLDERS, guarded } from "@/lib/images/route-guard";

export const maxDuration = 60;

const body = z.object({
  id: z.string(), parts: z.number().int().min(1).max(1000), size: z.number().int().min(1),
  folder: z.enum(FOLDERS), name: z.string().max(300), type: z.string().max(100),
});

/** Assemble the pieces of a large upload, then check and convert it like any other. */
export async function POST(req: Request) {
  return guarded(req, async () => {
    const p = body.safeParse(await req.json().catch(() => null));
    if (!p.success) return bad("Invalid upload.");
    const why = p.data.folder === "library" || p.data.folder === "downloads" || p.data.folder === "client" ? checkLibraryName(p.data.name, p.data.type) : checkNameAndType(p.data.name, p.data.type);
    if (why) return bad(why);
    const img = await completeParts(p.data.id, p.data.parts, p.data.size, p.data.folder, p.data.name);
    return NextResponse.json({ ok: true, ...img });
  });
}
