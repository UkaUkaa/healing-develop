/** Reading and saving entries. Every save writes a revision, so history and restore come for free. */
import { and, asc, count, desc, eq, inArray, isNotNull } from 'drizzle-orm';
import { invalidateContent, PUBLIC_BASE } from './store';
import { normalizePath, putRedirect } from './redirects';
import { RESERVED_SLUGS } from './pages';
import { formatWhen, STATUS_LABEL } from './admin';
import { diff, logAction, type AuditAction } from './audit';
import { entryView, type Names } from './audit-view';
import { entries, getDb, revisions, serviceDoctors, users, type EntryType, type Snapshot, type Status } from './db';

export type Entry = typeof entries.$inferSelect;

export const listEntries = (type: EntryType) =>
  getDb().select().from(entries).where(eq(entries.type, type)).orderBy(asc(entries.title));

export async function getEntry(type: EntryType, id: number) {
  if (!Number.isInteger(id)) return undefined;
  const [row] = await getDb().select().from(entries).where(and(eq(entries.id, id), eq(entries.type, type))).limit(1);
  return row;
}

export async function countByType() {
  const rows = await getDb().select({ type: entries.type, n: count() }).from(entries).groupBy(entries.type);
  return Object.fromEntries(rows.map((r) => [r.type, r.n])) as Partial<Record<EntryType, number>>;
}

/** Ids on the other side of the doctor ↔ service link. */
export async function getLinks(entry: Pick<Entry, 'id' | 'type'>): Promise<number[]> {
  const db = getDb();
  if (entry.type === 'doctor') {
    const rows = await db.select({ id: serviceDoctors.serviceId }).from(serviceDoctors).where(eq(serviceDoctors.doctorId, entry.id));
    return rows.map((r) => r.id);
  }
  if (entry.type === 'service') {
    const rows = await db.select({ id: serviceDoctors.doctorId }).from(serviceDoctors).where(eq(serviceDoctors.serviceId, entry.id));
    return rows.map((r) => r.id);
  }
  return [];
}

export interface EntryChange {
  title: string;
  status: Status;
  data: Record<string, unknown>;
  links: number[];
  /** Scheduled publication / end of a promo. Left out = keep what the entry has. */
  publishAt?: Date | null;
  expiresAt?: Date | null;
  /** New page address. The old one starts redirecting to it. Left out = keep. */
  slug?: string;
}

const iso = (d: Date | null) => (d ? d.toISOString() : null);

/** An entry as the journal compares it: what its editor shows — states and dates as texts, linked entries by name. */
async function forJournal(e: { type: EntryType; slug: string; title: string; status: Status; publishAt: Date | null; expiresAt: Date | null; data: unknown }, links: number[]) {
  const all = await getDb().select({ id: entries.id, type: entries.type, slug: entries.slug, title: entries.title }).from(entries)
    .where(inArray(entries.type, ['doctor', 'service']));
  const names: Names = { service: new Map(), doctor: new Map() };
  for (const r of all) names[r.type as 'doctor' | 'service'].set(r.slug, r.title);
  let data = e.data as Record<string, unknown>;
  if (e.type === 'news') {
    // A news item with no rubric chosen is shown under one picked by its title — that is what the editor displays.
    const { NEWS_CATEGORIES, newsCategoryOf } = await import('@/lib/content');
    const id = data.categoryId;
    data = { ...data, categoryId: (NEWS_CATEGORIES.find((c) => c.id === id) ?? newsCategoryOf(e.slug, e.title)).title };
  }
  const linked = all.filter((r) => links.includes(r.id)).map((r) => r.title).sort((a, b) => a.localeCompare(b, 'uk'));
  return {
    title: e.title, slug: e.slug, status: STATUS_LABEL[e.status],
    publishAt: e.publishAt ? formatWhen(e.publishAt) : '', expiresAt: e.expiresAt ? formatWhen(e.expiresAt) : '',
    // A doctor's services, a service's doctors.
    [e.type === 'doctor' ? 'Послуги' : 'Лікарі']: linked,
    data: entryView(e.type, data, names),
  };
}

export async function saveEntry(entry: Entry, change: EntryChange, userId: number | null, note = '') {
  const now = new Date();
  // Scripts (content import) save with no user and are not journalled.
  const was = userId ? await forJournal(entry, await getLinks(entry)) : null;
  const publishAt = change.publishAt === undefined ? entry.publishAt : change.publishAt;
  const expiresAt = change.expiresAt === undefined ? entry.expiresAt : change.expiresAt;
  const slug = change.slug ?? entry.slug;
  const moved = slug !== entry.slug;
  // Code and other entries refer to a doctor or a service by its first address — remember it.
  if (moved) change.data = { key: entry.slug, ...change.data };
  await getDb().transaction(async (tx) => {
    await tx.update(entries)
      .set({ slug, title: change.title, status: change.status, data: change.data, publishAt, expiresAt, updatedAt: now, updatedBy: userId })
      .where(eq(entries.id, entry.id));
    // A draft was never public, so nobody can have its old address.
    if (moved && entry.status !== 'draft') {
      const base = PUBLIC_BASE[entry.type];
      await putRedirect(tx, normalizePath(`${base}${entry.slug}`), `${base}${slug}/`, userId);
    }

    if (entry.type === 'doctor' || entry.type === 'service') {
      const mine = entry.type === 'doctor' ? serviceDoctors.doctorId : serviceDoctors.serviceId;
      await tx.delete(serviceDoctors).where(eq(mine, entry.id));
      const other: EntryType = entry.type === 'doctor' ? 'service' : 'doctor';
      const valid = change.links.length
        ? await tx.select({ id: entries.id }).from(entries).where(and(eq(entries.type, other), inArray(entries.id, change.links)))
        : [];
      if (valid.length) {
        await tx.insert(serviceDoctors).values(
          valid.map((v) => (entry.type === 'doctor' ? { doctorId: entry.id, serviceId: v.id } : { serviceId: entry.id, doctorId: v.id })),
        );
      }
      change.links = valid.map((v) => v.id);
    }

    const snapshot: Snapshot = {
      slug,
      title: change.title,
      status: change.status,
      publishAt: iso(publishAt),
      expiresAt: iso(expiresAt),
      data: change.data,
      links: change.links,
    };
    await tx.insert(revisions).values({ entryId: entry.id, userId, createdAt: now, note, snapshot });
  });
  // The public site must show the change on the very next page view.
  invalidateContent();

  if (was && userId) {
    const created = note === CREATED;
    const action: AuditAction = created ? 'create' : note.startsWith(RESTORED) ? 'restore' : 'update';
    const next = await forJournal({ type: entry.type, slug, title: change.title, status: change.status, publishAt, expiresAt, data: change.data }, change.links);
    // A new entry starts empty, so everything typed into it is listed.
    const changes = diff(created ? {} : was, next);
    await logAction({
      userId, action, section: entry.type, target: change.title, targetId: entry.id,
      note: created ? '' : note || (changes.length ? '' : 'Збережено без змін'), changes,
    });
  }
}

/** Notes saveEntry() recognises: the editors pass the first one for a new entry, restoreRevision() starts with the second. */
export const CREATED = 'Створено';
const RESTORED = 'Відновлено версію';

const TRANSLIT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i',
  к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch',
  ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia', ы: 'y', э: 'e', ё: 'e', ъ: '',
};

/** "Знижка на МРТ у грудні" → "znyzhka-na-mrt-u-hrudni" (page address). */
export function slugify(text: string) {
  return text.toLowerCase()
    .replace(/[а-яіїєґё]/g, (c) => TRANSLIT[c] ?? '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90)
    .replace(/-+$/, '');
}

/** Creates an empty draft with a free address; the caller fills it with saveEntry(). */
export async function createEntry(type: EntryType, title: string, userId: number): Promise<Entry> {
  const db = getDb();
  const base = slugify(title) || type;
  const taken = new Set((await db.select({ slug: entries.slug }).from(entries).where(eq(entries.type, type))).map((r) => r.slug));
  // A text page lives at the top level of the site and must not shadow what is already there.
  if (type === 'page') for (const s of RESERVED_SLUGS) taken.add(s);
  let slug = base;
  for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
  const now = new Date();
  const [res] = await db.insert(entries).values({ type, slug, title, status: 'draft', data: {}, createdAt: now, updatedAt: now, updatedBy: userId });
  return (await getEntry(type, res.insertId))!;
}

/** Removes an entry together with its history. Cannot be undone. */
export async function deleteEntry(entry: Entry, userId: number) {
  const was = await forJournal(entry, await getLinks(entry));
  await getDb().delete(entries).where(eq(entries.id, entry.id));
  invalidateContent();
  // The journal keeps what the entry held, since its own history goes with it.
  await logAction({ userId, action: 'delete', section: entry.type, target: entry.title, targetId: entry.id, changes: diff(was, {}) });
}

export const listRevisions = (entryId: number, limit = 30) =>
  getDb()
    .select({ id: revisions.id, createdAt: revisions.createdAt, note: revisions.note, author: users.name })
    .from(revisions)
    .leftJoin(users, eq(users.id, revisions.userId))
    .where(eq(revisions.entryId, entryId))
    .orderBy(desc(revisions.id))
    .limit(limit);

/** Puts one entry back to a saved version. Other entries are not touched. */
export async function restoreRevision(entry: Entry, revisionId: number, userId: number, label: string) {
  const [rev] = await getDb().select().from(revisions).where(and(eq(revisions.id, revisionId), eq(revisions.entryId, entry.id))).limit(1);
  if (!rev) return false;
  const s = rev.snapshot;
  await saveEntry(entry, {
    title: s.title, status: s.status, data: s.data, links: s.links ?? [],
    publishAt: s.publishAt ? new Date(s.publishAt) : null,
    expiresAt: s.expiresAt ? new Date(s.expiresAt) : null,
  }, userId, `${RESTORED} від ${label}`);
  return true;
}

/** Handles the "Відновити" button of the history list. */
export async function restoreFromForm(entry: Entry, form: FormData, userId: number) {
  const id = Number(form.get('revision'));
  const [rev] = await getDb().select({ createdAt: revisions.createdAt }).from(revisions)
    .where(and(eq(revisions.id, id), eq(revisions.entryId, entry.id))).limit(1);
  return rev ? restoreRevision(entry, id, userId, formatWhen(rev.createdAt)) : false;
}

export const recentChanges = (limit = 8) =>
  getDb()
    .select({
      id: revisions.id, createdAt: revisions.createdAt, note: revisions.note, author: users.name,
      entryId: entries.id, type: entries.type, title: entries.title,
    })
    .from(revisions)
    .innerJoin(entries, eq(entries.id, revisions.entryId))
    .leftJoin(users, eq(users.id, revisions.userId))
    // Changes made by people; the initial import is not interesting here.
    .where(isNotNull(revisions.userId))
    .orderBy(desc(revisions.id))
    .limit(limit);
