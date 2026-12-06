/** News and promos share one list page and one editor; this is what differs between them. */
import type { EntryType } from './db';

export const KINDS = {
  news: {
    type: 'news' as EntryType, section: 'news' as const, publicBase: '/news/',
    title: 'Новини', one: 'новину', add: 'Додати новину', all: 'Усі новини', fresh: 'Нова новина',
    lead: 'Новини та корисні статті. Нова публікація з’являється на сайті одразу після збереження зі станом «На сайті».',
    empty: 'Новин ще немає. Додайте першу — вона з’явиться в розділі «Новини» на сайті.',
    plural: ['новина', 'новини', 'новин'] as [string, string, string],
  },
  promos: {
    type: 'promo' as EntryType, section: 'promos' as const, publicBase: '/promo/',
    title: 'Акції', one: 'акцію', add: 'Додати акцію', all: 'Усі акції', fresh: 'Нова акція',
    lead: 'Акції та спеціальні пропозиції. Після дати завершення акція сама зникає з сайту.',
    empty: 'Акцій ще немає. Додайте першу — на сайті з’явиться розділ «Акції».',
    plural: ['акція', 'акції', 'акцій'] as [string, string, string],
  },
};
export type Kind = keyof typeof KINDS;
export const isKind = (v: string | undefined): v is Kind => v === 'news' || v === 'promos';
