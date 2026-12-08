/** Settings groups stored in the `settings` table. */
import { eq } from 'drizzle-orm';
import { getDb, settings } from './db';
import { invalidateContent } from './store';
import { diff, logAction } from './audit';
import { DEFAULT_BOOKING, type BookingSettings } from '@/lib/content';

export async function readBookingSettings(): Promise<BookingSettings> {
  const [row] = await getDb().select().from(settings).where(eq(settings.key, 'booking')).limit(1);
  return { ...DEFAULT_BOOKING, ...(row?.value as Partial<BookingSettings> | undefined) };
}

export async function saveBookingSettings(value: BookingSettings, userId: number) {
  const now = new Date();
  const was = await readBookingSettings();
  await getDb().insert(settings).values({ key: 'booking', value: { ...value }, updatedAt: now, updatedBy: userId })
    .onDuplicateKeyUpdate({ set: { value: { ...value }, updatedAt: now, updatedBy: userId } });
  invalidateContent();
  const changes = diff(was, value);
  await logAction({ userId, action: 'update', section: 'booking', note: changes.length ? '' : 'Збережено без змін', changes });
}

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i;
/** "a@x.ua, b@y.ua" or one per line → clean list; `bad` is the first thing that is not an address. */
export function parseEmails(raw: string): { list: string[]; bad?: string } {
  const parts = raw.split(/[\s,;]+/).map((p) => p.trim().toLowerCase()).filter(Boolean);
  const bad = parts.find((p) => !EMAIL.test(p) || p.length > 120);
  return { list: [...new Set(parts)].slice(0, 5), bad };
}
