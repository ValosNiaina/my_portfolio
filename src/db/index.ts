import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;
const g = globalThis as unknown as { __db?: DB };

/** Neon via Vercel sets DATABASE_URL; POSTGRES_URL is the same pooled URL under another name. */
export const dbUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
export const hasDb = () => Boolean(dbUrl());

/** Lazily-created client. One connection per serverless instance; `prepare: false` for poolers (Neon -pooler URLs). */
export function db(): DB {
  if (!dbUrl()) throw new Error("DATABASE_URL is not set");
  if (!g.__db) {
    const client = postgres(dbUrl(), { max: 1, prepare: false, idle_timeout: 20 });
    g.__db = drizzle(client, { schema });
  }
  return g.__db;
}

export { schema };
