import "server-only";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";

let salt: string | null = null;
/** Server-side secret used to hash visitor ids and IPs; created once and kept in the settings table. */
export async function secret() {
  if (salt) return salt;
  const [row] = await db().select().from(s.settings).where(eq(s.settings.key, "analytics_secret"));
  if (row) return (salt = (row.value as { v: string }).v);
  const v = randomBytes(32).toString("hex");
  await db().insert(s.settings).values({ key: "analytics_secret", value: { v } }).onConflictDoNothing();
  const [again] = await db().select().from(s.settings).where(eq(s.settings.key, "analytics_secret"));
  return (salt = (again.value as { v: string }).v);
}
