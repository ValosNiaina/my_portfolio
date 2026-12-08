export const isDemo = process.env.NEXT_PUBLIC_DEMO === "1";

/** POST JSON to an API route. On the static demo there is no server, so it fakes success. */
export async function submitJson(url: string, body: unknown): Promise<{ ok: boolean; error?: string; ref?: string }> {
  if (isDemo) {
    await new Promise((r) => setTimeout(r, 900));
    return { ok: true, ref: "DEMO" };
  }
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return await res.json();
  } catch {
    return { ok: false, error: "Network error. Please try again." };
  }
}
