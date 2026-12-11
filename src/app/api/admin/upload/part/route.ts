import { NextResponse } from "next/server";
import { savePart } from "@/lib/storage";
import { bad, guarded } from "@/lib/images/route-guard";

/** One piece of a large upload (hosting limits a request to 4.5 MB). */
export async function POST(req: Request) {
  return guarded(req, async () => {
    const form = await req.formData();
    const id = String(form.get("id") ?? "");
    const index = Number(form.get("index"));
    const chunk = form.get("chunk");
    if (!(chunk instanceof Blob)) return bad("Invalid upload piece.");
    await savePart(id, index, Buffer.from(await chunk.arrayBuffer()));
    return NextResponse.json({ ok: true });
  });
}
