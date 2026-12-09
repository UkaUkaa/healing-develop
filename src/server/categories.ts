/**
 * Service categories editable in the admin panel: names, descriptions, order, new ones, removal.
 *
 * The site reads them from CATEGORIES (src/data/services.ts), as it always did. The saved list
 * replaces the contents of that array in place, so menus, the catalogue, the footer and the booking
 * form pick it up without knowing where it came from. Nothing saved = the list the code ships with.
 */
import { eq } from 'drizzle-orm';
import { entries, getDb, settings } from './db';
import { invalidateContent } from './store';
import { diff, logAction } from './audit';
import { slugify } from './entries';
import { CATEGORIES, type Category } from '@/data/services';

const KEY = 'categories';
export const MAX_CATEGORIES = 12;

/** What the code ships with (read once, before anything is laid over it). */
export const DEFAULT_CATEGORIES: Category[] = CATEGORIES.map((c) => ({ ...c }));

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Whatever is stored → a valid list: ids unique, names present. Null when there is nothing usable. */
export function cleanCategories(raw: unknown): Category[] | null {
  const list = (raw as { list?: unknown } | undefined)?.list;
  if (!Array.isArray(list)) return null;
  const out: Category[] = [];
  for (const item of list as Record<string, unknown>[]) {
    const id = text(item?.id, 40);
    const title = text(item?.title, 60);
    if (!/^[a-z0-9-]+$/.test(id) || !title || out.some((c) => c.id === id)) continue;
    out.push({ id, title, short: text(item.short, 24) || title, description: text(item.description, 300), menu: item.menu !== false });
  }
  return out.length ? out.slice(0, MAX_CATEGORIES) : null;
}

/** Puts the saved list (or the built-in one) into the array the site reads. Called on every content load. */
export function applyCategories(raw: unknown) {
  const list = cleanCategories(raw) ?? DEFAULT_CATEGORIES;
  CATEGORIES.splice(0, CATEGORIES.length, ...list.map((c) => ({ ...c })));
}

/** For admin pages: they are not behind the content store, so they read the list themselves. */
export async function readCategories(): Promise<Category[]> {
  const [row] = await getDb().select().from(settings).where(eq(settings.key, KEY)).limit(1);
  applyCategories(row?.value);
  return CATEGORIES.map((c) => ({ ...c }));
}

/** How many services (published or not) sit in each category. */
export async function countServicesByCategory(list: Category[]): Promise<Record<string, number>> {
  const rows = await getDb().select({ data: entries.data }).from(entries).where(eq(entries.type, 'service'));
  const counts: Record<string, number> = Object.fromEntries(list.map((c) => [c.id, 0]));
  for (const r of rows) {
    const id = (r.data as { category?: string }).category;
    // A service whose category is gone is shown in the first one — count it there.
    counts[id && id in counts ? id : list[0].id]++;
  }
  return counts;
}

/**
 * Moves every service of a removed category into another one. A service whose category was already
 * unknown is shown in the first category, so it moves together with that one.
 */
export async function moveServices(fromId: string, toId: string, info: { known: string[]; first: string; from: string; to: string }, userId: number) {
  const db = getDb();
  const rows = await db.select({ id: entries.id, data: entries.data }).from(entries).where(eq(entries.type, 'service'));
  const mine = rows.filter((r) => {
    const id = (r.data as { category?: string }).category;
    return id === fromId || (fromId === info.first && !(id && info.known.includes(id)));
  });
  for (const r of mine) await db.update(entries).set({ data: { ...(r.data as object), category: toId } }).where(eq(entries.id, r.id));
  if (!mine.length) return;
  invalidateContent();
  await logAction({
    userId, action: 'update', section: 'category', target: info.from,
    note: `Послуги перенесено до категорії «${info.to}»: ${mine.length}`,
    changes: [{ field: 'Категорія послуг', before: info.from, after: info.to }],
  });
}

/** Id for a new category, made from its title: "Стоматологія" → "stomatolohiia". */
export function newCategoryId(title: string, taken: string[]): string {
  const base = slugify(title).slice(0, 32).replace(/-+$/, '') || 'category';
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

const view = (list: Category[]) => Object.fromEntries(list.map((c, i) => [c.title, {
  'Місце у списку': `${i + 1}`, 'Коротка назва': c.short, 'Опис': c.description, 'У меню та на головній': c.menu ? 'так' : 'ні',
}]));

export async function saveCategories(list: Category[], userId: number, note = '') {
  const was = await readCategories();
  const now = new Date();
  const value = { list };
  await getDb().insert(settings).values({ key: KEY, value, updatedAt: now, updatedBy: userId })
    .onDuplicateKeyUpdate({ set: { value, updatedAt: now, updatedBy: userId } });
  applyCategories(value);
  invalidateContent();
  const changes = diff(view(was), view(list));
  await logAction({ userId, action: 'update', section: 'category', note: note || (changes.length ? '' : 'Збережено без змін'), changes });
}
