import "server-only";
import { z } from "zod";
import { requireAdmin, UnauthorizedError } from "@/lib/auth";
import { logActivity, runWithAudit, type AuditMeta } from "@/lib/audit";

export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string; fields?: Record<string, string> };

/**
 * Wraps a server action: checks the session, validates input, catches errors.
 * With `audit`, every successful run is written to the activity log (module,
 * action, item id from input.id unless the action sets it with auditNote()).
 */
export function adminAction<S extends z.ZodType, T = undefined>(schema: S, fn: (input: z.output<S>) => Promise<T | void>, audit?: AuditMeta<z.output<S>>) {
  return async (raw: z.input<S>): Promise<ActionResult<T>> => {
    try {
      const admin = await requireAdmin();
      const parsed = schema.safeParse(raw);
      if (!parsed.success) {
        const fields: Record<string, string> = {};
        for (const i of parsed.error.issues) fields[i.path.join(".")] ??= i.message;
        return { ok: false, error: "Please fix the highlighted fields.", fields };
      }
      const input = parsed.data;
      if (!audit) return { ok: true, data: ((await fn(input)) ?? undefined) as T };
      const inputId = input && typeof input === "object" && "id" in input ? (input as { id?: unknown }).id : undefined;
      const { out, note } = await runWithAudit({ entityId: typeof inputId === "number" || typeof inputId === "string" ? inputId : null }, () => fn(input));
      await logActivity({
        actor: admin.email, module: audit.module,
        action: typeof audit.action === "function" ? audit.action(input) : audit.action,
        ...note,
      });
      return { ok: true, data: (out ?? undefined) as T };
    } catch (e) {
      if (e instanceof UnauthorizedError) return { ok: false, error: "Your session has expired. Please sign in again." };
      if (e instanceof Error && e.message.startsWith("USER:")) return { ok: false, error: e.message.slice(5) };
      console.error("[admin action]", e);
      return { ok: false, error: "Something went wrong. Nothing was saved." };
    }
  };
}

export const userError = (msg: string) => new Error("USER:" + msg);
