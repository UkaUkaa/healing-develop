/**
 * Creates the first administrator (or resets that account's password) from
 * ADMIN_LOGIN / ADMIN_NAME / ADMIN_PASSWORD in the environment or .env.
 */
import { eq } from 'drizzle-orm';
import { closeDb, getDb, users } from '../src/server/db';
import { hashPassword, MIN_PASSWORD } from '../src/server/password';

const login = (process.env.ADMIN_LOGIN ?? '').trim().toLowerCase();
const name = (process.env.ADMIN_NAME ?? '').trim() || 'Адміністратор';
const password = process.env.ADMIN_PASSWORD ?? '';

if (!login || password.length < MIN_PASSWORD) {
  console.error(`Set ADMIN_LOGIN and ADMIN_PASSWORD (at least ${MIN_PASSWORD} characters) in .env first.`);
  process.exit(1);
}

const db = getDb();
const passwordHash = await hashPassword(password);
const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.login, login));
if (existing) {
  await db.update(users).set({ passwordHash, role: 'admin', blocked: false }).where(eq(users.id, existing.id));
  console.log(`Password updated for administrator "${login}".`);
} else {
  await db.insert(users).values({ login, name, role: 'admin', passwordHash, createdAt: new Date() });
  console.log(`Administrator "${login}" created.`);
}
await closeDb();
