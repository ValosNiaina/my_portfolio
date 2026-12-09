import "server-only";
import { and, eq, lt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db, schema as s } from "@/db";

export async function clientIp() {
  const h = await headers();
  return (h.get("x-nf-client-connection-ip") || h.get("x-forwarded-for")?.split(",")[0] || "unknown").trim();
}

/** Fixed-window limiter stored in Postgres (works across serverless instances). */
export async function rateLimit(key: string, max: number, windowMin: number) {
  const d = db();
  await d.delete(s.loginAttempts).where(and(eq(s.loginAttempts.key, key), lt(s.loginAttempts.windowStart, new Date(Date.now() - windowMin * 60_000))));
  const [row] = await d.insert(s.loginAttempts).values({ key, count: 1 })
    .onConflictDoUpdate({ target: s.loginAttempts.key, set: { count: sql`${s.loginAttempts.count} + 1` } })
    .returning();
  return row.count <= max;
}
