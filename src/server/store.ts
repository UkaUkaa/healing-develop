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
import { and, eq, isNull, lte, or } from 'drizzle-orm';
import { entries, getDb, redirects, serviceDoctors, settings, type EntryType } from './db';
import { mergeBooking, getImage, setContent, type BookingSettings, type ContentState, type DoctorContent, type NewsContent, type PageContent, type Promo, type PromoContent, type SeoData, type ServiceContent } from '@/lib/content';
import { FOOTER_LINKS, MAIN_NAV, type NavItem } from '@/data/navigation';
import { mergeHome, type HomeContent } from '@/data/home';
import { mergeAbout, type AboutContent } from '@/data/about';
import type { PageHead } from '@/data/heads';
import { CATEGORIES, SERVICES, SERVICE_ALIASES, relinkServices, resetServiceLookup, type ServiceMeta } from '@/data/services';
import { doctorGroupId } from '@/data/doctors';
import { applySite, mergeSite, type SiteSettings } from './site-settings';
import { applyCategories } from './categories';
import { applyDoctorGroups } from './doctor-groups';
import { BINOTEL } from '@/data/analytics';

const MAX_AGE_MS = 30_000;
const PROMO_LINK: NavItem = { label: 'Акції', href: '/promo/' };

/** Where entries of each type live on the public site. */
export const PUBLIC_BASE: Record<EntryType, string> = { doctor: '/doctors/', service: '/services/', news: '/news/', promo: '/promo/', page: '/' };

let redirectMap = new Map<string, string>();
/** Footer links added for text pages on the previous load (replaced on the next one). */
let footerPages: NavItem[] = [];

/** Address this path permanently moved to, if any. */
export function findRedirect(pathname: string): string | undefined {
  if (!redirectMap.size) return undefined;
  let path = pathname;
  try { path = decodeURIComponent(path); } catch { /* keep */ }
  path = path.replace(/\/+$/, '').toLowerCase();
  const to = redirectMap.get(path);
  // Never send a page to itself.
  return to && to.split('#')[0].replace(/\/+$/, '').toLowerCase() !== path ? to : undefined;
}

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
  ended: !!r.expiresAt && r.expiresAt <= new Date(),
  image: getImage('news', (r.data as Partial<PromoContent>).cover),
});

async function load() {
  const db = getDb();
  const now = new Date();
  const [all, links, moved, saved] = await Promise.all([
    db.select().from(entries).where(and(
      eq(entries.status, 'published'),
      or(isNull(entries.publishAt), lte(entries.publishAt, now)),
    )),
    db.select().from(serviceDoctors),
    db.select({ from: redirects.fromPath, to: redirects.toPath }).from(redirects),
    db.select().from(settings),
  ]);
  // Past its end date an entry leaves the site — except a promo its editor chose to keep as "ended".
  const rows = all.filter((r) => !r.expiresAt || r.expiresAt > now
    || (r.type === 'promo' && (r.data as Partial<PromoContent>).afterEnd === 'show'));
  const setting = (key: string) => saved.find((r) => r.key === key)?.value;
  applySite(mergeSite(setting('site') as Partial<SiteSettings> | undefined));
  applyCategories(setting('categories'));
  applyDoctorGroups(setting('doctor-groups'));
  Object.assign(BINOTEL, { getcall: '', calltracking: '', ...setting('binotel-widgets') });
  redirectMap = new Map(moved.map((r) => [r.from, r.to]));

  const seo: Record<string, SeoData> = {};
  const aliases = { doctor: {} as Record<string, string>, service: {} as Record<string, string> };
  for (const r of rows) {
    const { seo: own, key } = r.data as { seo?: SeoData; key?: string };
    if (r.type === 'page') continue;
    if (own) seo[`${PUBLIC_BASE[r.type]}${r.slug}/`] = own;
    if (key && key !== r.slug && (r.type === 'doctor' || r.type === 'service')) aliases[r.type][key] = r.slug;
  }
  // Pages: built-in ones only carry search-engine settings, the rest are text pages.
  const pages: PageContent[] = [];
  let home = mergeHome();
  let about = mergeAbout();
  const heads: Record<string, Partial<PageHead>> = {};
  const footer: NavItem[] = [];
  for (const r of rows.filter((x) => x.type === 'page').sort((a, b) => a.id - b.id)) {
    const d = r.data as { system?: string; seo?: SeoData; seoDescription?: string; summary?: string; inFooter?: boolean } & Partial<PageContent>;
    if (d.system) {
      if ((d as { head?: object }).head) heads[d.system] = (d as { head: Partial<PageHead> }).head;
      if (d.system === '/') home = mergeHome((d as { home?: Partial<HomeContent> }).home);
      if (d.system === '/about/') about = mergeAbout((d as { about?: Partial<AboutContent> }).about);
      seo[d.system] = { ...d.seo, ...(d.seoDescription ? { description: d.seoDescription } : {}) };
      continue;
    }
    if (d.seo) seo[`/${r.slug}/`] = d.seo;
    pages.push({ slug: r.slug, title: r.title, summary: d.summary ?? '', intro: d.intro ?? [], sections: d.sections ?? [], seoDescription: d.seoDescription ?? '' });
    if (d.inFooter) footer.push({ label: r.title, href: `/${r.slug}/` });
  }
  FOOTER_LINKS.splice(0, FOOTER_LINKS.length, ...FOOTER_LINKS.filter((l) => !footerPages.includes(l)), ...footer);
  footerPages = footer;

  for (const k of Object.keys(SERVICE_ALIASES)) delete SERVICE_ALIASES[k];
  Object.assign(SERVICE_ALIASES, aliases.service);

  const doctorRows = rows.filter((r) => r.type === 'doctor');
  const slugById = new Map(doctorRows.map((r) => [r.id, r.slug]));

  const state: ContentState = {
    pages,
    home,
    about,
    heads,
    booking: mergeBooking(setting('booking') as Partial<BookingSettings> | undefined),
    seo,
    doctorAliases: aliases.doctor,
    services: {},
    doctors: doctorRows.map((r) => {
      const { group, ...data } = r.data as { group?: string };
      return {
        slug: r.slug,
        group: doctorGroupId(group),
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
      const { content, order, ...meta } = r.data as { content?: ServiceContent; order?: number; category?: string };
      // A service whose category was removed is shown in the first one rather than nowhere.
      if (!CATEGORIES.some((c) => c.id === meta.category)) meta.category = CATEGORIES[0].id;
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
  resetServiceLookup();
  // Links to services in the home and about pages follow the services' current addresses.
  state.home = relinkServices(state.home);
  state.about = relinkServices(state.about);
  // The "Акції" link exists only while at least one promo is running.
  for (const [nav, after] of [[MAIN_NAV, '/news/'], [FOOTER_LINKS, '/news/']] as [NavItem[], string][]) {
    const at = nav.findIndex((n) => n.href === PROMO_LINK.href);
    if (at >= 0) nav.splice(at, 1);
    if (state.promos.some((p) => !p.ended)) nav.splice(nav.findIndex((n) => n.href === after) + 1, 0, PROMO_LINK);
  }
  setContent(state);
  loadedAt = Date.now();
}
