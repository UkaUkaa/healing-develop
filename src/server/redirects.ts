/**
 * Permanent (301) redirects. Two sources: addresses of the previous site typed in by hand
 * ("Перенаправлення" in the admin panel) and page addresses changed in an editor.
 * The public site reads them from memory (src/server/store.ts).
 */
import { desc, eq } from 'drizzle-orm';
import { getDb, redirects, users } from './db';
import { invalidateContent } from './store';
import { logAction } from './audit';

type Tx = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];
type Runner = ReturnType<typeof getDb> | Tx;

const RESERVED = /^\/(admin|media|_image|_astro)(\/|$)/;

/** "https://healing.zt.ua/Poslugi/MRT/?x=1" → "/poslugi/mrt" — the form redirects are stored and looked up in. */
export function normalizePath(raw: string): string {
  let path = raw.trim();
  try { path = new URL(path).pathname; } catch { path = path.split(/[?#]/)[0]; }
  try { path = decodeURIComponent(path); } catch { /* keep as typed */ }
  if (!path.startsWith('/')) path = `/${path}`;
  return path.replace(/\/{2,}/g, '/').replace(/\/+$/, '').toLowerCase();
}

/** Where a redirect leads: a path on this site, with the closing slash pages here have. */
function cleanTarget(raw: string, hosts: string[]): string | null {
  let path = raw.trim();
  if (/^https?:\/\//i.test(path)) {
    let url: URL;
    try { url = new URL(path); } catch { return null; }
    if (!hosts.includes(url.hostname.replace(/^www\./, ''))) return null;
    path = url.pathname + url.hash;
  }
  if (!path.startsWith('/') || path.startsWith('//')) return null;
  const [pathname, hash = ''] = path.split('#');
  const last = pathname.split('/').at(-1) ?? '';
  const withSlash = pathname.endsWith('/') || last.includes('.') ? pathname : `${pathname}/`;
  return withSlash + (hash ? `#${hash}` : '');
}

export const listRedirects = () =>
  getDb()
    .select({ id: redirects.id, fromPath: redirects.fromPath, toPath: redirects.toPath, createdAt: redirects.createdAt, author: users.name })
    .from(redirects)
    .leftJoin(users, eq(users.id, redirects.createdBy))
    .orderBy(desc(redirects.id));

/**
 * Writes "from → to" and keeps the table flat: nothing may lead to an address that itself
 * redirects, and the target never redirects away again.
 */
export async function putRedirect(db: Runner, from: string, to: string, userId: number | null) {
  const toKey = normalizePath(to);
  // The target is a live page again — an old redirect away from it would hide it.
  await db.delete(redirects).where(eq(redirects.fromPath, toKey));
  // Everything that led to the old address now leads straight to the new one.
  const all = await db.select().from(redirects);
  for (const r of all) {
    if (r.fromPath !== from && normalizePath(r.toPath) === from) await db.update(redirects).set({ toPath: to }).where(eq(redirects.id, r.id));
  }
  await db.delete(redirects).where(eq(redirects.fromPath, from));
  await db.insert(redirects).values({ fromPath: from, toPath: to, createdAt: new Date(), createdBy: userId });
}

/** Adds a redirect typed in by a person. Returns an error text for the form, or null when saved. */
export async function addRedirect(rawFrom: string, rawTo: string, userId: number, hosts: string[], journal = true): Promise<string | null> {
  if (!rawFrom.trim()) return 'Вкажіть стару адресу.';
  const from = normalizePath(rawFrom);
  if (!from) return 'Головну сторінку перенаправити не можна.';
  if (from.length > 255) return 'Стара адреса задовга.';
  if (RESERVED.test(from)) return 'Цю адресу використовує сам сайт, перенаправити її не можна.';
  let to = cleanTarget(rawTo, hosts.map((h) => h.replace(/^www\./, '')));
  // The target itself has moved — lead straight to where it is now.
  if (to) {
    const [next] = await getDb().select({ toPath: redirects.toPath }).from(redirects).where(eq(redirects.fromPath, normalizePath(to))).limit(1);
    if (next) to = next.toPath;
  }
  if (!to) return 'Нова адреса має бути сторінкою цього сайту, наприклад /services/mrt-3t/.';
  if (to.length > 255) return 'Нова адреса задовга.';
  if (normalizePath(to) === from) return 'Стара і нова адреси однакові.';
  if (RESERVED.test(normalizePath(to))) return 'Сюди перенаправляти не можна.';
  const [old] = await getDb().select({ toPath: redirects.toPath }).from(redirects).where(eq(redirects.fromPath, from)).limit(1);
  await getDb().transaction((tx) => putRedirect(tx, from, to, userId));
  invalidateContent();
  if (journal) {
    await logAction({
      userId, action: old ? 'update' : 'create', section: 'redirect', target: `${from} → ${to}`,
      changes: [{ field: 'Нова адреса', before: old?.toPath ?? '', after: to }],
    });
  }
  return null;
}

export const MAX_IMPORT_LINES = 2000;

/**
 * Adds many redirects at once: one "old address, new address" pair per line, as copied from a
 * spreadsheet (tab between the columns) or a CSV file (comma or semicolon).
 * Lines that cannot be saved come back with the reason, so they can be fixed and sent again.
 */
export async function importRedirects(text: string, userId: number, hosts: string[]) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const failed: { line: string; reason: string }[] = [];
  let added = 0;
  for (const raw of lines.slice(0, MAX_IMPORT_LINES)) {
    const line = raw.trim();
    if (!line) continue;
    const clean = (parts: string[]) => parts.map((c) => c.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    // Columns first (so a heading with spaces stays two cells), then plain "old new" or "old → new".
    let cells = clean(line.split(/[\t;,]/));
    if (cells.length !== 2) cells = clean(line.split(/\s+(?:→|->|=>)\s+|\s+/));
    const isAddress = (c: string) => c.startsWith('/') || /^https?:\/\//i.test(c);
    if (cells.length !== 2) { failed.push({ line, reason: 'у рядку мають бути дві адреси: стара і нова' }); continue; }
    // A heading row from the spreadsheet ("Стара адреса; Нова адреса") is simply skipped.
    if (!cells.some(isAddress)) continue;
    const problem = await addRedirect(cells[0], cells[1], userId, hosts, false);
    if (problem) failed.push({ line, reason: problem.replace(/\.$/, '').replace(/^./, (c) => c.toLowerCase()) });
    else added += 1;
  }
  const skipped = Math.max(0, lines.length - MAX_IMPORT_LINES);
  // One line for the whole list — a line per address would bury everything else in the journal.
  if (added) {
    await logAction({
      userId, action: 'import', section: 'redirect', target: `${added} шт.`,
      note: failed.length ? `Не збережено рядків: ${failed.length}` : '',
    });
  }
  return { added, failed, skipped };
}

export async function deleteRedirect(id: number, userId: number) {
  if (!Number.isInteger(id)) return;
  const [old] = await getDb().select().from(redirects).where(eq(redirects.id, id)).limit(1);
  await getDb().delete(redirects).where(eq(redirects.id, id));
  invalidateContent();
  if (old) await logAction({ userId, action: 'delete', section: 'redirect', target: `${old.fromPath} → ${old.toPath}` });
}
