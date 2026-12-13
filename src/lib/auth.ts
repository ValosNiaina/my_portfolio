import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db, hasDb, schema as s } from "@/db";
import { logActivity } from "@/lib/audit";

export const SESSION_COOKIE = "vn_session";
const SESSION_DAYS = 7;
const MAX_ATTEMPTS = 5;
const WINDOW_MIN = 15;
// bcrypt hash of a random string: compared against when the email is unknown, so timing doesn't reveal valid emails
const DUMMY_HASH = "$2b$12$EDO11QWZkbehZGjYK6snSOfuIKw69hWngLNWYY/uTyAfjDx1D1Wem";

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

async function clientIp() {
  const h = await headers();
  return (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "unknown").trim();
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
  // the typed email and password are never logged
  if (!a || !b) { await logActivity({ module: "auth", action: "sign_in_blocked" }); return { ok: false, error: "rate" }; }

  const admin = await db().query.admins.findFirst({ where: eq(s.admins.email, email) });
  const valid = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_HASH);
  if (!admin || !valid) { await logActivity({ module: "auth", action: "sign_in_failed" }); return { ok: false, error: "invalid" }; }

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
  await logActivity({ actor: admin.email, module: "auth", action: "sign_in" });
  return { ok: true };
}

async function startSession(adminId: number) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db().insert(s.sessions).values({ id: sha256(token), adminId, expiresAt });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires: expiresAt,
  });
}

/** The setup code from the ADMIN_SETUP_TOKEN env variable (set by the owner in Vercel), or null when unset/too short. */
export function setupToken() {
  const t = (process.env.ADMIN_SETUP_TOKEN ?? "").trim();
  return t.length >= 16 ? t : null;
}

export type SetupResult = { ok: true } | { ok: false; error: "disabled" | "rate" | "code" };

/**
 * Create the admin account, or reset its email/password, with the setup code.
 * Only the site owner can know the code (it lives in the hosting settings).
 * All other sessions are signed out; the caller is signed in.
 */
export async function setupAdmin(code: string, emailRaw: string, password: string): Promise<SetupResult> {
  const expected = setupToken();
  if (!expected) return { ok: false, error: "disabled" };
  const ip = await clientIp();
  if (!(await allowAttempt(`setup:${ip}`))) return { ok: false, error: "rate" };
  const a = Buffer.from(sha256(code.trim())), b = Buffer.from(sha256(expected));
  if (!timingSafeEqual(a, b)) { await logActivity({ module: "auth", action: "setup_failed" }); return { ok: false, error: "code" }; }
  await db().delete(s.loginAttempts).where(eq(s.loginAttempts.key, `setup:${ip}`));

  const email = emailRaw.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await db().select({ id: s.admins.id }).from(s.admins).limit(1);
  let id: number;
  if (existing.length) {
    // single-admin site: the one account gets the new email + password
    id = existing[0].id;
    await db().update(s.admins).set({ email, passwordHash }).where(eq(s.admins.id, id));
    await db().delete(s.sessions).where(eq(s.sessions.adminId, id));
  } else {
    [{ id }] = await db().insert(s.admins).values({ email, passwordHash }).returning({ id: s.admins.id });
  }
  await startSession(id);
  await logActivity({ actor: email, module: "auth", action: existing.length ? "account_reset" : "account_created" });
  return { ok: true };
}

export async function adminExists() {
  const r = await db().select({ id: s.admins.id }).from(s.admins).limit(1);
  return r.length > 0;
}

export async function changeEmail(adminId: number, current: string, emailRaw: string) {
  const admin = await db().query.admins.findFirst({ where: eq(s.admins.id, adminId) });
  if (!admin || !(await bcrypt.compare(current, admin.passwordHash))) return "password" as const;
  const email = emailRaw.trim().toLowerCase();
  const taken = await db().query.admins.findFirst({ where: eq(s.admins.email, email) });
  if (taken && taken.id !== adminId) return "taken" as const;
  await db().update(s.admins).set({ email }).where(eq(s.admins.id, adminId));
  await logActivity({ actor: email, module: "auth", action: "email_change", changes: [{ field: "email", from: admin.email, to: email }] });
  return "ok" as const;
}

export async function logout() {
  const who = await getAdmin().catch(() => null);
  if (who) await logActivity({ actor: who.email, module: "auth", action: "sign_out" });
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db().delete(s.sessions).where(eq(s.sessions.id, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

/** The signed-in admin, or null. Always checks the session in the database. */
export async function getAdmin() {
  if (!hasDb()) return null;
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
  await logActivity({ actor: admin.email, module: "auth", action: "password_change" });
  return true;
}
