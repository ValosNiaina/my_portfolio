export const isDemo = process.env.NEXT_PUBLIC_DEMO === "1";

export type SubmitResult = { ok: boolean; ref?: string; error?: string; fields?: Record<string, string> };

/** POST JSON to an API route. On the static demo there is no server, so it fakes success. */
export async function submitJson(url: string, body: unknown): Promise<SubmitResult> {
  if (isDemo) {
    await new Promise((r) => setTimeout(r, 900));
    return { ok: true, ref: "DEMO" };
  }
  try {
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    const res = await fetch(base + url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return await res.json();
  } catch {
    return { ok: false, error: "generic" };
  }
}

/** Translate an error code like "min:20" with the dictionary. */
export function errText(code: string | undefined, e: Record<string, string>) {
  if (!code) return "";
  const [k, n] = code.split(":");
  return (e[k] ?? e.generic).replace("{n}", n ?? "");
}
