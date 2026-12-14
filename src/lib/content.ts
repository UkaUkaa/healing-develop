/**
 * Typed access to site content (services, doctors, news) and their images.
 * The content itself comes from the database: src/server/store.ts loads what is visible
 * right now and hands it over with setContent() before a page is rendered.
 */
import type { ImageMetadata } from 'astro';
import { categoryById, SERVICES, type ServiceMeta } from '@/data/services';
import { DEFAULT_HOME, type HomeContent } from '@/data/home';
import { DEFAULT_ABOUT, type AboutContent } from '@/data/about';
import { HEADS, type PageHead } from '@/data/heads';
import { PHONES } from '@/data/site';
import { DOCTOR_GROUPS, type DoctorGroupId } from '@/data/doctors';

// ——— Block model ———
export type Block =
  | { t: 'p'; x: string }
  | { t: 'h'; l: number; x: string }
  | { t: 'ul'; items: string[]; ordered?: boolean }
  /** `wrap`: the photo stands at that side and the text flows around it; `small` makes it a third of the text width instead of a half. */
  | { t: 'img'; src: string; alt: string; caption?: string; wrap?: 'left' | 'right'; small?: boolean }
  /** `href`: "book" opens the booking form, otherwise a page of the site or a full https address. */
  | { t: 'btn'; label: string; href: string }
  | { t: 'note'; x: string }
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
  /** Education and qualification, one fact per item. */
  education?: string[];
  /** Ids of the centres (src/data/site.ts) where the doctor sees patients. */
  locations?: string[];
  /** Reception hours: seven items, Monday first; an empty one = no reception that day. */
  schedule?: { days: string[]; note: string };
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
  /** Chosen in the admin panel; older items get it from the title. */
  categoryId?: string;
}

export interface PromoContent extends Body {
  /** One or two sentences for the list and the top of the page. */
  summary: string;
  seoDescription: string;
  /** Service the promo belongs to (slug), if any. */
  service?: string;
  cover?: string | null;
  /** After the end date: disappear from the site (default) or stay as an ended promo. */
  afterEnd?: 'hide' | 'show';
}
export interface Promo extends PromoContent {
  slug: string;
  title: string;
  /** End of the promo, ISO. */
  endsAt: string | null;
  /** The end date has passed; the promo stays on the site only as an archive page. */
  ended: boolean;
  image?: ImageMetadata;
}

// ——— Current content (set by src/server/store.ts) ———
/** What an editor typed for search engines; every field is optional. */
export interface SeoData {
  /** Full <title>, used as typed. */
  title?: string;
  /** Description for built-in pages (others keep theirs in `seoDescription`). */
  description?: string;
  /** Main heading of the page when it should differ from the name. */
  h1?: string;
  noindex?: boolean;
}

/** An extra question of the booking form, added in the admin panel. Its answer goes into the e-mail only. */
export interface BookingExtraField {
  label: string;
  /** One line of text, one choice from a list, or a single "yes" tick. */
  type: 'text' | 'select' | 'check';
  /** Choices of a "select" field. */
  options: string[];
  required: boolean;
  hint: string;
}
export const EXTRA_FIELD_TYPES: Record<BookingExtraField['type'], string> = { text: 'Рядок тексту', select: 'Вибір зі списку', check: 'Позначка «так»' };
export const MAX_EXTRA_FIELDS = 5;
/** Form name of an extra field: by its place in the list. */
export const extraFieldName = (i: number) => `extra_${i}`;

/** Booking form settings from the admin panel ("Форма запису"). */
export interface BookingSettings {
  /** Mailboxes that receive requests. Used on the server only. */
  recipients: string[];
  showDoctor: boolean;
  showComment: boolean;
  /** Names of the built-in fields as visitors see them. */
  labels: { name: string; phone: string; service: string; doctor: string; comment: string };
  phoneHint: string;
  commentHint: string;
  /** Extra questions, in the order they are shown, after the built-in ones. */
  fields: BookingExtraField[];
  /** Shown after a request has been sent. */
  successText: string;
}
export const DEFAULT_BOOKING: BookingSettings = {
  recipients: [],
  showDoctor: true,
  showComment: true,
  labels: { name: 'Ваше ім’я', phone: 'Телефон', service: 'Напрям або послуга', doctor: 'Лікар', comment: 'Коментар' },
  phoneHint: 'Адміністратор зателефонує, щоб узгодити час.',
  commentHint: 'Будь ласка, не описуйте тут діагнози чи результати обстежень — лікар уточнить усе на прийомі.',
  fields: [],
  successText: 'Адміністратор центру зателефонує вам найближчим часом, щоб узгодити час візиту.',
};
/** Saved settings over the defaults; a setting added later still has a value. */
export const mergeBooking = (saved: Partial<BookingSettings> | undefined): BookingSettings => ({
  ...DEFAULT_BOOKING, ...saved,
  labels: { ...DEFAULT_BOOKING.labels, ...saved?.labels },
  fields: Array.isArray(saved?.fields) ? saved.fields : [],
});

/** Text page created in the admin panel, shown at "/<slug>/". */
export interface PageContent {
  slug: string;
  title: string;
  summary: string;
  intro: Block[];
  sections: Section[];
  seoDescription: string;
}

export interface ContentState {
  booking: BookingSettings;
  pages: PageContent[];
  /** Page path ("/news/x/") → its search-engine settings. */
  seo: Record<string, SeoData>;
  /** First address of a doctor → the current one, after a rename. */
  doctorAliases: Record<string, string>;
  services: Record<string, ServiceContent>;
  doctors: { slug: string; group: DoctorGroupId; data: DoctorContent }[];
  news: { slug: string; data: NewsContent }[];
  promos: Promo[];
  home: HomeContent;
  about: AboutContent;
  heads: Record<string, Partial<PageHead>>;
}
let state: ContentState = { booking: DEFAULT_BOOKING, pages: [], seo: {}, doctorAliases: {}, services: {}, doctors: [], news: [], promos: [], home: DEFAULT_HOME, about: DEFAULT_ABOUT, heads: {} };
let doctorCache: Doctor[] | null = null;
let newsCache: NewsItem[] | null = null;

export function setContent(next: ContentState) {
  state = next;
  doctorCache = null;
  newsCache = null;
}

export const getBookingSettings = (): BookingSettings => state.booking;

export const getPages = (): PageContent[] => state.pages;
export const getPage = (slug: string) => state.pages.find((p) => p.slug === slug);
export const pageUrl = (slug: string) => `/${slug}/`;

const NO_SEO: SeoData = {};
/** Search-engine settings of the page at this path (empty object when nothing was set). */
export const getSeo = (pathname: string): SeoData => state.seo[pathname] ?? NO_SEO;
/** Paths editors closed from search engines. */
export const hiddenFromSearch = () => new Set(Object.entries(state.seo).filter(([, s]) => s.noindex).map(([path]) => path));

const EMPTY_BODY = { intro: [], sections: [], faq: [], prices: [] };
const EMPTY_SERVICE: ServiceContent = {
  source: '', seoTitle: '', seoDescription: '', sourceLead: '', cover: null, locationsMentioned: [], ...EMPTY_BODY,
};

const imageFiles = import.meta.glob<ImageMetadata>('/src/assets/**/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' });

/** Photos uploaded in the admin panel are stored as "<id>-<width>x<height>.webp" (see src/server/uploads.ts). */
/** A photo uploaded in the admin panel (as opposed to one shipped with the site). */
export const isUpload = (file: string | null | undefined) => Boolean(file && UPLOADED.test(file));
const UPLOADED = /^[a-z0-9]{16}-(\d{1,5})x(\d{1,5})\.webp$/;

/** Image by the name kept in an entry: a file from src/assets (demo content) or an uploaded photo. */
export function getImage(dir: 'services' | 'doctors' | 'news' | 'site', file: string | null | undefined): ImageMetadata | undefined {
  if (!file) return undefined;
  const size = UPLOADED.exec(file);
  if (size) return { src: `/media/${file}`, width: Number(size[1]), height: Number(size[2]), format: 'webp' };
  return imageFiles[`/src/assets/${dir}/${file}`];
}

// ——— Services ———
export interface Service extends ServiceMeta {
  content: ServiceContent;
  cover?: ImageMetadata;
}

export function getServices(): Service[] {
  return SERVICES.map((meta) => toService(meta, state.services[meta.slug]));
}
/** A service created in the admin panel has only what its editor fills in — the rest stays empty. */
export function toService(meta: ServiceMeta, saved?: Partial<ServiceContent>): Service {
  const content = { ...EMPTY_SERVICE, ...saved };
  return { ...meta, content, cover: getImage('services', content.cover) };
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

export function toDoctor(slug: string, group: DoctorGroupId, data: DoctorContent, services: string[]): Doctor {
  return {
    ...EMPTY_BODY,
    ...data,
    slug,
    group,
    groupTitle: (DOCTOR_GROUPS.find((g) => g.id === group) ?? DOCTOR_GROUPS.at(-1)!).title,
    image: getImage('doctors', data.photo),
    services,
    shortName: shortName(data.name),
  };
}

export function getDoctors(): Doctor[] {
  if (doctorCache) return doctorCache;
  doctorCache = state.doctors
    .map(({ slug, group, data }) => toDoctor(slug, group, data, SERVICES.filter((s) => s.doctors.includes(slug)).map((s) => s.slug)))
    .sort((a, b) => a.name.localeCompare(b.name, 'uk'));
  return doctorCache;
}

export const getDoctor = (slug: string) => {
  const current = state.doctorAliases[slug] ?? slug;
  return getDoctors().find((d) => d.slug === current);
};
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

export const newsCategoryOf = (slug: string, title: string): NewsCategory => {
  if (/флебектом|варикоз/i.test(title)) return NEWS_CATEGORIES[1];
  if (/шунтув|тромб|аневризм|ендартеректом|симпатектом|аорт/i.test(title + slug)) return NEWS_CATEGORIES[0];
  return NEWS_CATEGORIES[2];
};

export function toNewsItem(slug: string, raw: NewsContent): NewsItem {
  const data = { ...EMPTY_BODY, ...raw };
  const firstP = [...data.intro, ...data.sections.flatMap((s) => s.blocks)].find((b) => b.t === 'p') as { x: string } | undefined;
  return {
    ...data,
    slug,
    category: NEWS_CATEGORIES.find((c) => c.id === data.categoryId) ?? newsCategoryOf(slug, data.title),
    image: getImage('news', data.cover),
    excerpt: firstP ? truncate(firstP.x, 190) : '',
  };
}

export function getNews(): NewsItem[] {
  newsCache ??= state.news
    .map(({ slug, data }) => toNewsItem(slug, data))
    .sort((a, b) => (b.published.localeCompare(a.published)) || a.order - b.order);
  return newsCache;
}

// ——— Home page ———
export const getHome = (): HomeContent => state.home;
export const getAbout = (): AboutContent => state.about;
/** Heading texts of a built-in list page: what the editor saved over the defaults. */
export const getHead = (path: string): PageHead => ({ ...HEADS[path]?.defaults, ...state.heads[path] } as PageHead);
/** Photo of a home section: "site/file.jpg" for the ones shipped with the site, a bare name for uploads. */
export function homeImage(value: string | null | undefined) {
  if (!value) return undefined;
  const [dir, file] = value.includes('/') ? value.split('/') : ['site', value];
  return getImage(dir as 'site' | 'services', file);
}
/** Values for the {…} marks in home page texts. */
export const homeVars = () => ({
  'лікарів': getDoctors().length,
  'спеціалістів': pluralUk(getDoctors().length, ['спеціаліст', 'спеціалісти', 'спеціалістів']),
  'послуг': SERVICES.length,
  'напрямів': SERVICES.filter((s) => categoryById(s.category).menu).length,
  'телефон': PHONES.main.display,
});

// ——— Promos ———
/** Running promos, the one ending soonest first. */
export const getPromos = (): Promo[] => state.promos.filter((p) => !p.ended);
/** Promos that ended but were left on the site, the latest first. */
export const getEndedPromos = (): Promo[] => state.promos.filter((p) => p.ended).reverse();
export const getPromo = (slug: string) => state.promos.find((p) => p.slug === slug);
export const promoUrl = (slug: string) => `/promo/${slug}/`;
/** "до 31 грудня 2026 р." in Kyiv time. */
export function formatPromoEnd(iso: string | null, prefix = 'до ') {
  if (!iso) return '';
  return `${prefix}${new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso))}`;
}

export const newsUrl = (slug: string) => `/news/${slug}/`;

const MONTHS = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
/** Human date for partial ISO dates ("2026-10" → "Жовтень 2026"). */
export function formatPublished(iso: string) {
  const [y, m] = iso.split('-');
  if (!m) return `${y} рік`;
  const month = MONTHS[Number(m) - 1] ?? '';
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
