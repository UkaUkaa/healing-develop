/**
 * Pages of two kinds, both stored as entries of type "page":
 *  – text pages an editor creates ("/<address>/", rendered by src/pages/[page].astro);
 *  – pages built into the site (home, lists, "Про центр", "Контакти"). Their layout lives in code;
 *    the admin panel only sets how search engines see them. `data.system` holds their path.
 */
import { eq } from 'drizzle-orm';
import { entries, getDb, revisions, settings, type Snapshot } from './db';
import { fromFlat } from './body';
import type { Block } from '@/lib/content';
import privacy from '@/content/privacy.json';

export interface SystemPage {
  /** Stored as the entry's slug. */
  key: string;
  path: string;
  name: string;
  /** What the page shows when the editor leaves the fields empty. */
  title: string;
  description: string;
}

const BRAND = ' — медичний центр «ХІЛІНГ»';
export const SYSTEM_PAGES: SystemPage[] = [
  { key: 'home', path: '/', name: 'Головна', title: 'Медичний центр «ХІЛІНГ» у Житомирі — МРТ 3 Тесла, лікарі, хірургія, педіатрія', description: 'Багатопрофільний медичний центр у Житомирі для дорослих і дітей: МРТ 3 Тесла та 1,5 Тесла, УЗД, рентген, нейрохірургія, ортопедія, неврологія, педіатрія. Дві адреси, запис онлайн і за телефоном.' },
  { key: 'services', path: '/services/', name: 'Послуги (каталог)', title: `Послуги та напрями${BRAND}`, description: 'Усі напрями медичного центру «ХІЛІНГ» у Житомирі: діагностика (МРТ, УЗД, рентген), хірургія, консультації спеціалістів, дитячі лікарі, медичне перевезення.' },
  { key: 'doctors', path: '/doctors/', name: 'Лікарі (список)', title: `Лікарі${BRAND}`, description: 'Лікарі медичного центру «ХІЛІНГ» у Житомирі: нейрохірурги, ортопеди-травматологи, неврологи, кардіолог, судинні хірурги, педіатр і дитячі спеціалісти.' },
  { key: 'news', path: '/news/', name: 'Новини (список)', title: `Новини та корисні матеріали${BRAND}`, description: 'Новини медичного центру «ХІЛІНГ» у Житомирі: операції судинної хірургії та флебології, корисні матеріали про здоров’я, підготовку до аналізів і обстежень.' },
  { key: 'promo', path: '/promo/', name: 'Акції (список)', title: `Акції та спеціальні пропозиції${BRAND}`, description: 'Чинні акції та спеціальні пропозиції медичного центру «ХІЛІНГ» у Житомирі.' },
  { key: 'about', path: '/about/', name: 'Про центр', title: `Про медичний центр${BRAND}`, description: '«ХІЛІНГ» — приватний багатопрофільний медичний центр у Житомирі для дорослих і дітей: діагностика, хірургія, стаціонар і реабілітація. Історія, обладнання, підхід до пацієнтів, адреси.' },
  { key: 'contacts', path: '/contacts/', name: 'Контакти', title: `Контакти та адреси${BRAND}`, description: 'Адреси медичного центру «ХІЛІНГ» у Житомирі. Телефони для запису, email, маршрут і карта.' },
];
export const systemPage = (key: string) => SYSTEM_PAGES.find((p) => p.key === key);

/** Addresses a text page cannot take: the site already uses them. */
export const RESERVED_SLUGS = new Set([
  ...SYSTEM_PAGES.map((p) => p.key), 'admin', 'api', 'media', 'appointment', 'search', 'sitemap', 'robots', 'favicon', 'index', '404', '500',
]);

/**
 * Makes sure the built-in pages have their entries and, once, moves the privacy policy
 * from the demo files into the database. Safe to call any number of times.
 */
export async function seedPages() {
  const db = getDb();
  const have = new Set((await db.select({ slug: entries.slug }).from(entries).where(eq(entries.type, 'page'))).map((r) => r.slug));
  const now = new Date();
  const add = async (slug: string, title: string, data: Record<string, unknown>) => {
    const [res] = await db.insert(entries).values({ type: 'page', slug, title, status: 'published', data, createdAt: now, updatedAt: now });
    const snapshot: Snapshot = { slug, title, status: 'published', publishAt: null, expiresAt: null, data, links: [] };
    await db.insert(revisions).values({ entryId: res.insertId, userId: null, createdAt: now, note: 'Початкова версія', snapshot });
  };
  for (const p of SYSTEM_PAGES) if (!have.has(p.key)) await add(p.key, p.name, { system: p.path });

  // The policy is seeded once: if an editor deletes it later, it must not come back.
  const [seeded] = await db.select().from(settings).where(eq(settings.key, 'seeded')).limit(1);
  if (!seeded?.value.privacy) {
    if (!have.has('privacy')) {
      // The source uses h3/h4; here they are sections and sub-sections.
      const flat = (privacy.blocks as Block[]).map((b) => (b.t === 'h' ? { ...b, l: b.l <= 3 ? 2 : 3 } : b));
      await add('privacy', 'Політика конфіденційності', {
        ...fromFlat(flat),
        summary: '',
        inFooter: true,
        seoDescription: 'Політика конфіденційності та обробки персональних даних медичного центру «ХІЛІНГ»: які дані обробляються, з якою метою, як захищаються, права користувача.',
        seo: { h1: 'Політика конфіденційності та обробки персональних даних' },
      });
    }
    const value = { ...seeded?.value, privacy: true };
    await db.insert(settings).values({ key: 'seeded', value, updatedAt: now }).onDuplicateKeyUpdate({ set: { value, updatedAt: now } });
  }
}
