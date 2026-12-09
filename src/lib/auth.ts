import "server-only";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db, schema as s } from "@/db";

export const SESSION_COOKIE = "vn_session";
const SESSION_DAYS = 7;
const MAX_ATTEMPTS = 5;
const WINDOW_MIN = 15;
// bcrypt hash of a random string: compared against when the email is unknown, so timing doesn't reveal valid emails
const DUMMY_HASH = "$2b$12$EDO11QWZkbehZGjYK6snSOfuIKw69hWngLNWYY/uTyAfjDx1D1Wem";

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

async function clientIp() {
  const h = await headers();
  return (h.get("x-nf-client-connection-ip") || h.get("x-forwarded-for")?.split(",")[0] || "unknown").trim();
}

/** Returns true when the key is under the limit; counts this attempt. */
async function allowAttempt(key: string) {
  const d = db();
  const windowStart = new Date(Date.now() - WINDOW_MIN * 60_000);
  await d.delete(s.loginAttempts).where(and(eq(s.loginAttempts.key, key), lt(s.loginAttempts.windowStart, windowStart)));
  const [row] = await d.insert(s.loginAttempts).values({ key, count: 1 })
    .onConflictDoUpdate({ target: s.loginAttempts.key, set: { count: sql`${s.loginAttempts.count} + 1` } })
    .returning();
  return row.count <= MAX_ATTEMPTS;
}

export type LoginResult = { ok: true } | { ok: false; error: "invalid" | "rate" };

export async function login(emailRaw: string, password: string): Promise<LoginResult> {
  const email = emailRaw.trim().toLowerCase();
  const ip = await clientIp();
  const [a, b] = await Promise.all([allowAttempt(`ip:${ip}`), allowAttempt(`email:${email}`)]);
  if (!a || !b) return { ok: false, error: "rate" };

  const admin = await db().query.admins.findFirst({ where: eq(s.admins.email, email) });
  const valid = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_HASH);
  if (!admin || !valid) return { ok: false, error: "invalid" };

  await db().delete(s.loginAttempts).where(eq(s.loginAttempts.key, `email:${email}`));
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db().insert(s.sessions).values({ id: sha256(token), adminId: admin.id, expiresAt });
  // clean up expired sessions opportunistically
  await db().delete(s.sessions).where(lt(s.sessions.expiresAt, new Date()));

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  return { ok: true };
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db().delete(s.sessions).where(eq(s.sessions.id, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

/** The signed-in admin, or null. Always checks the session in the database. */
export async function getAdmin() {
  if (!process.env.DATABASE_URL) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const [row] = await db()
    .select({ id: s.admins.id, email: s.admins.email })
    .from(s.sessions)
    .innerJoin(s.admins, eq(s.admins.id, s.sessions.adminId))
    .where(and(eq(s.sessions.id, sha256(token)), gt(s.sessions.expiresAt, new Date())))
    .limit(1);
  return row ?? null;
}

/** For admin pages: redirect to the login page when not signed in. */
export async function requireAdminPage() {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export class UnauthorizedError extends Error {}

/** For server actions and admin API routes. */
export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) throw new UnauthorizedError("Not signed in");
  return admin;
}

export async function changePassword(adminId: number, current: string, next: string) {
  const admin = await db().query.admins.findFirst({ where: eq(s.admins.id, adminId) });
  if (!admin || !(await bcrypt.compare(current, admin.passwordHash))) return false;
  await db().update(s.admins).set({ passwordHash: await bcrypt.hash(next, 12) }).where(eq(s.admins.id, adminId));
  // sign out every other session
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  await db().delete(s.sessions).where(and(eq(s.sessions.adminId, adminId), sql`${s.sessions.id} <> ${sha256(token)}`));
  return true;
}
