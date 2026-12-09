import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;
const g = globalThis as unknown as { __db?: DB };

export const hasDb = () => Boolean(process.env.DATABASE_URL);

/** Lazily-created client. One connection per serverless instance; `prepare: false` for poolers (Neon -pooler URLs). */
export function db(): DB {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  if (!g.__db) {
    const client = postgres(process.env.DATABASE_URL, { max: 1, prepare: false, idle_timeout: 20 });
    g.__db = drizzle(client, { schema });
  }
  return g.__db;
}

export { schema };
