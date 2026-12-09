import "server-only";
import { z } from "zod";
import { requireAdmin, UnauthorizedError } from "@/lib/auth";

export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string; fields?: Record<string, string> };

/** Wraps a server action: checks the session, validates input, catches errors. */
export function adminAction<S extends z.ZodType, T = undefined>(schema: S, fn: (input: z.output<S>) => Promise<T | void>) {
  return async (raw: z.input<S>): Promise<ActionResult<T>> => {
    try {
      await requireAdmin();
      const parsed = schema.safeParse(raw);
      if (!parsed.success) {
        const fields: Record<string, string> = {};
        for (const i of parsed.error.issues) fields[i.path.join(".")] ??= i.message;
        return { ok: false, error: "Please fix the highlighted fields.", fields };
      }
      const data = (await fn(parsed.data)) ?? undefined;
      return { ok: true, data: data as T };
    } catch (e) {
      if (e instanceof UnauthorizedError) return { ok: false, error: "Your session has expired. Please sign in again." };
      if (e instanceof Error && e.message.startsWith("USER:")) return { ok: false, error: e.message.slice(5) };
      console.error("[admin action]", e);
      return { ok: false, error: "Something went wrong. Nothing was saved." };
    }
  };
}

export const userError = (msg: string) => new Error("USER:" + msg);
