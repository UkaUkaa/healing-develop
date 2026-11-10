/**
 * Typed access to JSON content (services, doctors, news) and their images.
 * Content files are plain JSON so editors can change text without touching markup.
 */
import type { ImageMetadata } from 'astro';
import { SERVICES, type ServiceMeta } from '@/data/services';
import { DOCTOR_GROUP, DOCTOR_GROUPS, type DoctorGroupId } from '@/data/doctors';

// ——— Block model ———
export type Block =
  | { t: 'p'; x: string }
  | { t: 'h'; l: number; x: string }
  | { t: 'ul'; items: string[]; ordered?: boolean }
  | { t: 'img'; src: string; alt: string }
  | { t: 'table'; rows: string[][] };

export type SectionKind = 'text' | 'when' | 'steps' | 'prep' | 'caution' | 'benefits' | 'faq-item' | 'prices' | 'included' | 'cta' | 'faq';

export interface Section {
  title: string;
  kind: SectionKind;
  level: number;
  blocks: Block[];
}
export interface FaqItem { q: string; a: Block[] }
export interface PriceGroup { title: string; note?: string; items: { name: string; price?: string }[] }

interface Body {
  intro: Block[];
  sections: Section[];
  faq: FaqItem[];
  prices: PriceGroup[];
  priceNote?: string;
}

export interface ServiceContent extends Body {
  source: string;
  seoTitle: string;
  seoDescription: string;
  sourceLead: string;
  cover: string | null;
  locationsMentioned: string[];
}

export interface DoctorContent extends Body {
  source: string;
  name: string;
  specialty: string;
  photo: string | null;
  seoDescription: string;
  experience: { years: number; over: boolean; label: string } | null;
  summary: string;
}

export interface NewsContent extends Body {
  source: string;
  title: string;
  seoDescription: string;
  /** ISO 8601 (year or year-month). The source only shows relative dates. */
  published: string;
  sourceDateLabel: string;
  order: number;
  cover: string | null;
}

// ——— Raw imports ———
const serviceFiles = import.meta.glob<ServiceContent>('/src/content/services/*.json', { eager: true, import: 'default' });
const doctorFiles = import.meta.glob<DoctorContent>('/src/content/doctors/*.json', { eager: true, import: 'default' });
const newsFiles = import.meta.glob<NewsContent>('/src/content/news/*.json', { eager: true, import: 'default' });

const imageFiles = import.meta.glob<ImageMetadata>('/src/assets/**/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' });

const slugOf = (path: string) => path.split('/').pop()!.replace(/\.json$/, '');

export function getImage(dir: 'services' | 'doctors' | 'news' | 'site', file: string | null | undefined): ImageMetadata | undefined {
  if (!file) return undefined;
  return imageFiles[`/src/assets/${dir}/${file}`];
}

// ——— Services ———
export interface Service extends ServiceMeta {
  content: ServiceContent;
  cover?: ImageMetadata;
}

export function getServices(): Service[] {
  return SERVICES.map((meta) => {
    const content = serviceFiles[`/src/content/services/${meta.slug}.json`];
    if (!content) throw new Error(`Missing content file for service "${meta.slug}"`);
    return { ...meta, content, cover: getImage('services', content.cover) };
  });
}

export const getService = (slug: string) => getServices().find((s) => s.slug === slug);

// ——— Doctors ———
export interface Doctor extends DoctorContent {
  slug: string;
  group: DoctorGroupId;
  groupTitle: string;
  image?: ImageMetadata;
  /** Service slugs this doctor is linked to. */
  services: string[];
  shortName: string;
}

const shortName = (full: string) => {
  const [last, first, middle] = full.split(' ');
  return [last, first && `${first[0]}.`, middle && `${middle[0]}.`].filter(Boolean).join(' ');
};

let doctorCache: Doctor[] | null = null;
export function getDoctors(): Doctor[] {
  if (doctorCache) return doctorCache;
  doctorCache = Object.entries(doctorFiles)
    .map(([path, data]) => {
      const slug = slugOf(path);
      const group = DOCTOR_GROUP[slug] ?? 'other';
      return {
        ...data,
        slug,
        group,
        groupTitle: DOCTOR_GROUPS.find((g) => g.id === group)!.title,
        image: getImage('doctors', data.photo),
        services: SERVICES.filter((s) => s.doctors.includes(slug)).map((s) => s.slug),
        shortName: shortName(data.name),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'uk'));
  return doctorCache;
}

export const getDoctor = (slug: string) => getDoctors().find((d) => d.slug === slug);
export const doctorUrl = (slug: string) => `/doctors/${slug}/`;
export const doctorsFor = (slugs: string[]) =>
  slugs.map((s) => getDoctor(s)).filter((d): d is Doctor => Boolean(d));

/** Specialty with the first letter capitalised and the redundant "Лікар" prefix trimmed. */
export function prettySpecialty(s: string) {
  const t = s.replace(/^Лікар(ка)?[\s-]+/i, '').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// ——— News ———
export interface NewsCategory { id: string; title: string }
export const NEWS_CATEGORIES: NewsCategory[] = [
  { id: 'vascular', title: 'Судинна хірургія' },
  { id: 'phlebology', title: 'Флебологія' },
  { id: 'health', title: 'Корисно знати' },
];

export interface NewsItem extends NewsContent {
  slug: string;
  category: NewsCategory;
  image?: ImageMetadata;
  excerpt: string;
}

const newsCategoryOf = (slug: string, title: string): NewsCategory => {
  if (/флебектом|варикоз/i.test(title)) return NEWS_CATEGORIES[1];
  if (/шунтув|тромб|аневризм|ендартеректом|симпатектом|аорт/i.test(title + slug)) return NEWS_CATEGORIES[0];
  return NEWS_CATEGORIES[2];
};

export function getNews(): NewsItem[] {
  return Object.entries(newsFiles)
    .map(([path, data]) => {
      const slug = slugOf(path);
      const firstP = [...data.intro, ...data.sections.flatMap((s) => s.blocks)].find((b) => b.t === 'p') as { x: string } | undefined;
      return {
        ...data,
        slug,
        category: newsCategoryOf(slug, data.title),
        image: getImage('news', data.cover),
        excerpt: firstP ? truncate(firstP.x, 190) : '',
      };
    })
    .sort((a, b) => (b.published.localeCompare(a.published)) || a.order - b.order);
}

export const newsUrl = (slug: string) => `/news/${slug}/`;

const MONTHS = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
/** Human date for partial ISO dates ("2026-10" → "Жовтень 2026"). */
export function formatPublished(iso: string) {
  const [y, m] = iso.split('-');
  if (!m) return `${y} рік`;
  const month = MONTHS[Number(m) - 1];
  return `${month.charAt(0).toUpperCase()}${month.slice(1)} ${y}`;
}

// ——— Text helpers ———
export function truncate(text: string, max: number) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:—–-]$/, '')}…`;
}

export function blocksToText(blocks: Block[]) {
  return blocks
    .map((b) => (b.t === 'p' || b.t === 'h' ? b.x : b.t === 'ul' ? b.items.join('; ') : ''))
    .filter(Boolean)
    .join(' ');
}

export function pluralUk(n: number, forms: [string, string, string]) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return forms[0];
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return forms[1];
  return forms[2];
}
