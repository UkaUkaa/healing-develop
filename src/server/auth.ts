/** Sign-in, sessions and roles for the admin panel. */
import { createHash, randomBytes } from 'node:crypto';
import type { AstroCookies } from 'astro';
import { and, eq, gt, lt } from 'drizzle-orm';
import { getDb, sessions, users, type Role } from './db';
import { hashPassword, verifyPassword } from './password';
import { logAction } from './audit';

export const SESSION_COOKIE = 'healing_admin';
const SESSION_DAYS = 14;

export interface SessionUser { id: number; login: string; name: string; role: Role }

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

// ——— Brute-force protection: 5 wrong passwords → 15 minutes pause for that login + address ———
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;
const fails = new Map<string, { count: number; until: number }>();

// A real hash to compare against when the login does not exist, so both cases take the same time.
let dummyHash: Promise<string> | undefined;

// Failed sign-ins go to the journal, but a robot guessing passwords must not fill the database:
// at most this many lines per ten minutes, the rest are dropped.
const MAX_FAIL_LINES = 30;
let failLines = { since: 0, count: 0 };
async function journalFail(login: string, ip: string, note: string, userId: number | null = null) {
  const now = Date.now();
  if (now - failLines.since > 10 * 60_000) failLines = { since: now, count: 0 };
  if (++failLines.count > MAX_FAIL_LINES) return;
  await logAction({ userId, userName: login.slice(0, 64), action: 'login-failed', section: 'auth', note, ip });
}

export type LoginResult = { ok: true; user: SessionUser } | { ok: false; reason: 'invalid' | 'blocked' | 'locked' };

export async function signIn(cookies: AstroCookies, login: string, password: string, ip: string): Promise<LoginResult> {
  const key = `${login.toLowerCase()}|${ip}`;
  const now = Date.now();
  const state = fails.get(key);
  if (state && state.until > now) return { ok: false, reason: 'locked' };

  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.login, login.toLowerCase())).limit(1);
  const valid = await verifyPassword(password, user?.passwordHash ?? (await (dummyHash ??= hashPassword(randomBytes(16).toString('hex')))));

  if (!user || !valid) {
    const count = (state && now - state.until < LOCK_MS ? state.count : 0) + 1;
    fails.set(key, { count, until: count >= MAX_FAILS ? now + LOCK_MS : 0 });
    if (fails.size > 5000) fails.clear();
    await journalFail(login, ip, count >= MAX_FAILS ? 'Неправильний логін або пароль; вхід призупинено на 15 хвилин' : 'Неправильний логін або пароль');
    return { ok: false, reason: 'invalid' };
  }
  fails.delete(key);
  if (user.blocked) {
    await journalFail(user.name, ip, 'Обліковий запис заблоковано', user.id);
    return { ok: false, reason: 'blocked' };
  }

  const token = randomBytes(32).toString('base64url');
  const created = new Date();
  const expires = new Date(now + SESSION_DAYS * 86_400_000);
  await db.delete(sessions).where(lt(sessions.expiresAt, created));
  await db.insert(sessions).values({ id: sha256(token), userId: user.id, createdAt: created, expiresAt: expires });
  await db.update(users).set({ lastLoginAt: created }).where(eq(users.id, user.id));

  cookies.set(SESSION_COOKIE, token, {
    path: '/admin',
    httpOnly: true,
    sameSite: 'lax',
    secure: import.meta.env.PROD,
    expires,
  });
  await logAction({ userId: user.id, userName: user.name, action: 'login', section: 'auth', ip });
  return { ok: true, user: { id: user.id, login: user.login, name: user.name, role: user.role } };
}

export async function getSessionUser(cookies: AstroCookies): Promise<SessionUser | null> {
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [row] = await getDb()
    .select({ id: users.id, login: users.login, name: users.name, role: users.role, blocked: users.blocked })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  if (!row || row.blocked) return null;
  return { id: row.id, login: row.login, name: row.name, role: row.role };
}

export async function signOut(cookies: AstroCookies) {
  const token = cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    const [row] = await getDb().select({ userId: sessions.userId }).from(sessions).where(eq(sessions.id, sha256(token))).limit(1);
    await getDb().delete(sessions).where(eq(sessions.id, sha256(token)));
    if (row) await logAction({ userId: row.userId, action: 'logout', section: 'auth' });
  }
  cookies.delete(SESSION_COOKIE, { path: '/admin' });
}

/** Ends every session of a user — used when the account is blocked or the password changes. */
export const endSessions = (userId: number) => getDb().delete(sessions).where(eq(sessions.userId, userId));
