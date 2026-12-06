/**
 * What the public site shows right now, kept in memory.
 *
 * Pages and components read content synchronously (getDoctors(), SERVICES, …), so before a page
 * is rendered the middleware calls ensureContent(): it loads everything visible from the database
 * and hands it to src/lib/content.ts. The copy is refreshed
 *   – right after any save in the admin panel (invalidateContent), and
 *   – at least once every 30 seconds, so scheduled publications and ended promos
 *     switch on time without anyone pressing a button.
 */
import { and, eq, gt, isNull, lte, or } from 'drizzle-orm';
import { entries, getDb, serviceDoctors } from './db';
import { setContent, type ContentState, type DoctorContent, type NewsContent, type Promo, type PromoContent, type ServiceContent } from '@/lib/content';
import { FOOTER_LINKS, MAIN_NAV, type NavItem } from '@/data/navigation';
import { SERVICES, type ServiceMeta } from '@/data/services';
import { DOCTOR_GROUPS, type DoctorGroupId } from '@/data/doctors';

const MAX_AGE_MS = 30_000;
const PROMO_LINK: NavItem = { label: 'Акції', href: '/promo/' };

let loadedAt = 0;
let loading: Promise<void> | null = null;

export function invalidateContent() {
  loadedAt = 0;
}

export function ensureContent() {
  if (Date.now() - loadedAt < MAX_AGE_MS) return;
  return (loading ??= load().finally(() => { loading = null; }));
}

export const toPromo = (r: Pick<typeof entries.$inferSelect, 'slug' | 'title' | 'expiresAt' | 'data'>): Promo => ({
  intro: [], sections: [], faq: [], prices: [], summary: '', seoDescription: '',
  ...(r.data as Partial<PromoContent>),
  slug: r.slug, title: r.title, endsAt: r.expiresAt?.toISOString() ?? null,
});

async function load() {
  const db = getDb();
  const now = new Date();
  const [rows, links] = await Promise.all([
    db.select().from(entries).where(and(
      eq(entries.status, 'published'),
      or(isNull(entries.publishAt), lte(entries.publishAt, now)),
      or(isNull(entries.expiresAt), gt(entries.expiresAt, now)),
    )),
    db.select().from(serviceDoctors),
  ]);

  const doctorRows = rows.filter((r) => r.type === 'doctor');
  const slugById = new Map(doctorRows.map((r) => [r.id, r.slug]));

  const state: ContentState = {
    services: {},
    doctors: doctorRows.map((r) => {
      const { group, ...data } = r.data as { group?: string };
      return {
        slug: r.slug,
        group: (DOCTOR_GROUPS.some((g) => g.id === group) ? group : 'other') as DoctorGroupId,
        data: { ...data, name: r.title } as DoctorContent,
      };
    }),
    news: rows.filter((r) => r.type === 'news').map((r) => ({ slug: r.slug, data: { ...r.data, title: r.title } as NewsContent })),
    promos: rows
      .filter((r) => r.type === 'promo')
      .sort((a, b) => (a.expiresAt?.getTime() ?? Infinity) - (b.expiresAt?.getTime() ?? Infinity))
      .map(toPromo),
  };

  const services = rows
    .filter((r) => r.type === 'service')
    .map((r) => {
      const { content, order, ...meta } = r.data as { content?: ServiceContent; order?: number };
      if (content) state.services[r.slug] = content;
      const doctors = links
        .filter((l) => l.serviceId === r.id)
        .map((l) => slugById.get(l.doctorId))
        .filter((slug): slug is string => Boolean(slug));
      return { order: order ?? Number.MAX_SAFE_INTEGER, meta: { ...meta, slug: r.slug, title: r.title, doctors } as ServiceMeta };
    })
    .sort((a, b) => a.order - b.order || a.meta.title.localeCompare(b.meta.title, 'uk'))
    .map((s) => s.meta);

  // SERVICES is imported by many components as a plain list — replace its contents in place.
  SERVICES.splice(0, SERVICES.length, ...services);
  // The "Акції" link exists only while at least one promo is running.
  for (const [nav, after] of [[MAIN_NAV, '/news/'], [FOOTER_LINKS, '/news/']] as [NavItem[], string][]) {
    const at = nav.findIndex((n) => n.href === PROMO_LINK.href);
    if (at >= 0) nav.splice(at, 1);
    if (state.promos.length) nav.splice(nav.findIndex((n) => n.href === after) + 1, 0, PROMO_LINK);
  }
  setContent(state);
  loadedAt = Date.now();
}
