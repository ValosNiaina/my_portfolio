// Creates (or resets the password of) the single admin account.
// Usage: npm run admin:create -- you@example.com
// The password is asked for interactively and never stored in plain text.
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline";
import * as s from "../src/db/schema";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) { console.error("Set DATABASE_URL first."); process.exit(1); }
const email = (process.argv[2] || "").trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error("Usage: npm run admin:create -- you@example.com"); process.exit(1); }

async function ask(q: string): Promise<string> {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD; // non-interactive (CI/tests)
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  // hide typed characters
  const w = (rl as unknown as { _writeToOutput: (s: string) => void });
  const orig = w._writeToOutput.bind(rl);
  let prompting = true;
  w._writeToOutput = (str: string) => (prompting && !str.startsWith(q) ? orig("*") : orig(str));
  return new Promise((res) => rl.question(q, (a) => { prompting = false; rl.close(); process.stdout.write("\n"); res(a); }));
}

const pw = await ask("Password (min 12 characters): ");
if (pw.length < 12) { console.error("Password must be at least 12 characters."); process.exit(1); }
if (!process.env.ADMIN_PASSWORD) {
  const again = await ask("Repeat password: ");
  if (again !== pw) { console.error("Passwords don't match."); process.exit(1); }
}

const client = postgres(url, { max: 1 });
const db = drizzle(client, { schema: s });
const hash = await bcrypt.hash(pw, 12);
await db.insert(s.admins).values({ email, passwordHash: hash })
  .onConflictDoUpdate({ target: s.admins.email, set: { passwordHash: hash } });
await client.end();
console.log(`Admin account ready for ${email}. Sign in at /admin.`);
