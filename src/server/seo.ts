/** Search-engine fields every editor has: title, heading, indexing and the page address. */
import { and, eq, ne } from 'drizzle-orm';
import { entries, getDb } from './db';
import { slugify, type Entry } from './entries';
import { str } from './admin';
import { RESERVED_SLUGS } from './pages';
import type { SeoData } from '@/lib/content';

/** Replaces `data.seo` with what was typed in the form; nothing typed = no key at all. */
export function withSeo<T extends Record<string, unknown>>(data: T, form: FormData): T {
  const { seo: _old, ...rest } = data;
  const title = str(form, 'seoTitle', 160);
  const h1 = str(form, 'seoH1', 200);
  const seo: SeoData = { ...(title ? { title } : {}), ...(h1 ? { h1 } : {}), ...(form.get('noindex') === 'on' ? { noindex: true } : {}) };
  return (Object.keys(seo).length ? { ...rest, seo } : rest) as T;
}

/** Address typed in the form → a slug that is valid and free, or an error for the editor. */
export async function readSlug(entry: Entry, form: FormData): Promise<{ ok: true; slug: string } | { ok: false; error: string }> {
  const raw = form.get('slug');
  if (typeof raw !== 'string') return { ok: true, slug: entry.slug };
  const slug = slugify(raw.trim().replace(/\/+$/, '').split('/').at(-1) ?? '');
  if (slug === entry.slug) return { ok: true, slug };
  if (slug.length < 2) return { ok: false, error: 'Адреса сторінки має складатися з латинських літер, цифр і дефісів, наприклад mrt-3t.' };
  if (entry.type === 'page' && RESERVED_SLUGS.has(slug)) return { ok: false, error: `Адресу «${slug}» використовує сам сайт. Оберіть іншу.` };
  const [taken] = await getDb().select({ title: entries.title }).from(entries)
    .where(and(eq(entries.type, entry.type), eq(entries.slug, slug), ne(entries.id, entry.id))).limit(1);
  if (taken) return { ok: false, error: `Адресу «${slug}» вже має інша сторінка — «${taken.title}». Оберіть іншу.` };
  return { ok: true, slug };
}
