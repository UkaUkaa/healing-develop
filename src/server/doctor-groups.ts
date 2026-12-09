/**
 * Doctor groups ("напрями" of the doctor filter) editable in the admin panel: names, order, new ones, removal.
 *
 * Works like service categories (./categories.ts): the site reads DOCTOR_GROUPS from src/data/doctors.ts,
 * and the saved list replaces the contents of that array in place. Nothing saved = the built-in list.
 */
import { eq } from 'drizzle-orm';
import { entries, getDb, settings } from './db';
import { invalidateContent } from './store';
import { diff, logAction } from './audit';
import { slugify } from './entries';
import { DEFAULT_DOCTOR_GROUPS, DOCTOR_GROUPS, type DoctorGroup } from '@/data/doctors';

const KEY = 'doctor-groups';
export const MAX_DOCTOR_GROUPS = 24;

/** Whatever is stored → a valid list: ids unique, names present. Null when there is nothing usable. */
export function cleanDoctorGroups(raw: unknown): DoctorGroup[] | null {
  const list = (raw as { list?: unknown } | undefined)?.list;
  if (!Array.isArray(list)) return null;
  const out: DoctorGroup[] = [];
  for (const item of list as Record<string, unknown>[]) {
    const id = typeof item?.id === 'string' ? item.id.trim().slice(0, 40) : '';
    const title = typeof item?.title === 'string' ? item.title.trim().slice(0, 60) : '';
    if (!/^[a-z0-9-]+$/.test(id) || !title || out.some((g) => g.id === id)) continue;
    out.push({ id, title });
  }
  return out.length ? out.slice(0, MAX_DOCTOR_GROUPS) : null;
}

/** Puts the saved list (or the built-in one) into the array the site reads. Called on every content load. */
export function applyDoctorGroups(raw: unknown) {
  const list = cleanDoctorGroups(raw) ?? DEFAULT_DOCTOR_GROUPS;
  DOCTOR_GROUPS.splice(0, DOCTOR_GROUPS.length, ...list.map((g) => ({ ...g })));
}

/** For admin pages: they are not behind the content store, so they read the list themselves. */
export async function readDoctorGroups(): Promise<DoctorGroup[]> {
  const [row] = await getDb().select().from(settings).where(eq(settings.key, KEY)).limit(1);
  applyDoctorGroups(row?.value);
  return DOCTOR_GROUPS.map((g) => ({ ...g }));
}

const groupOf = (data: unknown, list: DoctorGroup[]) => {
  const id = (data as { group?: string }).group;
  // A doctor whose group is gone is shown in the last one.
  return id && list.some((g) => g.id === id) ? id : list.at(-1)!.id;
};

/** How many doctors (published or not) are in each group. */
export async function countDoctorsByGroup(list: DoctorGroup[]): Promise<Record<string, number>> {
  const rows = await getDb().select({ data: entries.data }).from(entries).where(eq(entries.type, 'doctor'));
  const counts: Record<string, number> = Object.fromEntries(list.map((g) => [g.id, 0]));
  for (const r of rows) counts[groupOf(r.data, list)]++;
  return counts;
}

/** Id for a new group, made from its title: "Стоматологія" → "stomatolohiia". */
export function newDoctorGroupId(title: string, taken: string[]): string {
  const base = slugify(title).slice(0, 32).replace(/-+$/, '') || 'group';
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

/** Moves every doctor of a removed group into another one. `was` is the list before the change. */
export async function moveDoctors(fromId: string, toId: string, was: DoctorGroup[], toTitle: string, userId: number) {
  const db = getDb();
  const rows = await db.select({ id: entries.id, data: entries.data }).from(entries).where(eq(entries.type, 'doctor'));
  const mine = rows.filter((r) => groupOf(r.data, was) === fromId);
  for (const r of mine) await db.update(entries).set({ data: { ...(r.data as object), group: toId } }).where(eq(entries.id, r.id));
  if (!mine.length) return;
  invalidateContent();
  const from = was.find((g) => g.id === fromId)?.title ?? fromId;
  await logAction({
    userId, action: 'update', section: 'doctor-group', target: from,
    note: `Лікарів перенесено до напряму «${toTitle}»: ${mine.length}`,
    changes: [{ field: 'Напрям лікарів', before: from, after: toTitle }],
  });
}

const view = (list: DoctorGroup[]) => Object.fromEntries(list.map((g, i) => [g.title, { 'Місце у списку': `${i + 1}` }]));

export async function saveDoctorGroups(list: DoctorGroup[], userId: number) {
  const was = await readDoctorGroups();
  const now = new Date();
  const value = { list };
  await getDb().insert(settings).values({ key: KEY, value, updatedAt: now, updatedBy: userId })
    .onDuplicateKeyUpdate({ set: { value, updatedAt: now, updatedBy: userId } });
  applyDoctorGroups(value);
  invalidateContent();
  const changes = diff(view(was), view(list));
  await logAction({ userId, action: 'update', section: 'doctor-group', note: changes.length ? '' : 'Збережено без змін', changes });
}
