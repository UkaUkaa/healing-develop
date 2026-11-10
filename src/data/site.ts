/**
 * Single source of truth for clinic-wide facts.
 * Everything here is taken from healing.zt.ua (see README → "Джерела даних").
 * Fields that the source does not confirm are intentionally left out.
 */

declare const __SITE_INDEXING__: boolean;

export const INDEXING: boolean = typeof __SITE_INDEXING__ !== 'undefined' ? __SITE_INDEXING__ : false;

export interface Phone {
  display: string;
  href: string;
  note?: string;
}

export interface Location {
  id: 'berdychivska' | 'chudnivske';
  name: string;
  street: string;
  city: string;
  postalLocality: string;
  /** Only confirmed facts. */
  hours?: string;
  phones: Phone[];
  /** What the source explicitly places at this address. */
  confirmedServices: string[];
  mapQuery: string;
  reviewUrl: string;
}

const tel = (display: string): Phone => ({ display, href: `tel:+${display.replace(/\D/g, '').replace(/^0/, '380')}` });

export const PHONES = {
  main: { display: '+38 (097) 081-77-77', href: 'tel:+380970817777' } satisfies Phone,
  second: { display: '+38 (067) 357-18-65', href: 'tel:+380673571865' } satisfies Phone,
  transport: { display: '+38 (097) 081-77-77', href: 'tel:+380970817777', note: 'Медичне перевезення' } satisfies Phone,
  viber: { display: 'Viber', href: 'viber://chat?number=%2B380683848249' } satisfies Phone,
};

export const LOCATIONS: Location[] = [
  {
    id: 'berdychivska',
    name: 'вул. Велика Бердичівська, 77',
    street: 'вул. Велика Бердичівська, 77',
    city: 'Житомир',
    postalLocality: 'м. Житомир',
    phones: [PHONES.main, PHONES.second, { ...tel('067 261 81 29'), note: 'Рентген' }],
    confirmedServices: [
      'mrt-3t', 'ultrasound', 'x-ray', 'eeg', 'enmg', 'orthopedics', 'phlebology', 'gastroenterology',
      'dermatology', 'pulmonology', 'ent', 'infectious-diseases', 'pediatrics', 'pediatric-surgery',
      'pediatric-neurology', 'pediatric-orthopedics', 'child-psychology', 'speech-therapy', 'pediatric-gastroenterology',
    ],
    mapQuery: 'Житомир, вулиця Велика Бердичівська, 77',
    reviewUrl: 'https://g.page/r/CeGZFYFdAXqpEBM/review',
  },
  {
    id: 'chudnivske',
    name: 'Чуднівське шосе, 1',
    street: 'Чуднівське шосе, 1',
    city: 'Житомир',
    postalLocality: 'м. Житомир',
    hours: 'Цілодобово, без вихідних',
    phones: [PHONES.main, { ...tel('067 261 87 33'), note: 'Неврологія, ревматологія' }],
    confirmedServices: ['mrt-1-5t', 'neurology', 'rheumatology'],
    mapQuery: 'Житомир, Чуднівське шосе, 1',
    reviewUrl: 'https://g.page/r/Cfhmb3zwSfthEAE/review',
  },
];

export const SITE = {
  name: 'ХІЛІНГ',
  legalName: 'Медичний центр «ХІЛІНГ»',
  shortDescription: 'Багатопрофільний медичний центр для дорослих і дітей у Житомирі',
  city: 'Житомир',
  emails: { main: 'healing.zt.ua@gmail.com', privacy: 'info@healing.zt.ua' },
  license: 'Ліцензія на медичну практику, наказ МОЗ України № 1278 від 28.05.2020 р.',
  social: [
    { label: 'Instagram', href: 'https://www.instagram.com/healing.zt.ua/' },
    { label: 'Facebook', href: 'https://www.facebook.com/profile.php?id=61579317942449' },
  ],
  ct: {
    city: 'м. Малин',
    phone: { display: '+38 (098) 806-18-77', href: 'tel:+380988061877' } satisfies Phone,
  },
  partner: {
    name: 'Clinic Bel Etage',
    city: 'Дюссельдорф, Німеччина',
  },
  locale: 'uk_UA',
  lang: 'uk',
} as const;

export const mapsDirections = (query: string) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
export const mapsEmbed = (query: string) =>
  `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;

export const locationById = (id: Location['id']) => LOCATIONS.find((l) => l.id === id)!;
