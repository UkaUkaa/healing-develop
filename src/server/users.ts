import { asc, eq } from 'drizzle-orm';
import { getDb, users } from './db';

export type User = typeof users.$inferSelect;

export const listUsers = () => getDb().select().from(users).orderBy(asc(users.name));

export async function getUser(id: number) {
  if (!Number.isInteger(id)) return undefined;
  const [row] = await getDb().select().from(users).where(eq(users.id, id)).limit(1);
  return row;
}

export async function loginTaken(login: string, exceptId?: number) {
  const [row] = await getDb().select({ id: users.id }).from(users).where(eq(users.login, login)).limit(1);
  return Boolean(row && row.id !== exceptId);
}
