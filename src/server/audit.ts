/**
 * Action journal of the admin panel ("Журнал"): who did what, when, and what exactly changed.
 *
 * Every place that changes something calls logAction() after the change is saved. A journal line holds
 * the fields that differ as "було → стало" texts, so it stays readable after the thing itself is edited
 * again or deleted. The journal never stops an action: if a line cannot be written, the action still stands.
 */
import { and, count, desc, eq, gte, lt, type SQL } from 'drizzle-orm';
import { auditLog, getDb, users, type AuditChange } from './db';

export type AuditAction = 'create' | 'update' | 'delete' | 'restore' | 'import' | 'upload' | 'login' | 'login-failed' | 'logout';
export type AuditSection = 'doctor' | 'service' | 'news' | 'promo' | 'page' | 'settings' | 'booking' | 'binotel' | 'redirect' | 'user' | 'auth' | 'media';

export const ACTION_LABEL: Record<AuditAction, string> = {
  create: 'Створено', update: 'Змінено', delete: 'Видалено', restore: 'Відновлено з історії', import: 'Імпортовано',
  upload: 'Завантажено', login: 'Вхід до адмінпанелі', 'login-failed': 'Невдала спроба входу', logout: 'Вихід з адмінпанелі',
};
/** What the action was done to, in the form that follows the verb: "Змінено послугу". */
export const SECTION_NOUN: Record<AuditSection, string> = {
  doctor: 'лікаря', service: 'послугу', news: 'новину', promo: 'акцію', page: 'сторінку', settings: 'налаштування сайту',
  booking: 'форму запису', binotel: 'налаштування Binotel', redirect: 'перенаправлення', user: 'користувача', auth: '', media: 'фото',
};
/** Names of the sections in the filter. */
export const SECTION_LABEL: Record<AuditSection, string> = {
  service: 'Послуги', doctor: 'Лікарі', news: 'Новини', promo: 'Акції', page: 'Сторінки', settings: 'Налаштування сайту',
  booking: 'Форма запису', binotel: 'Дзвінки (Binotel)', redirect: 'Перенаправлення', user: 'Користувачі', auth: 'Вхід і вихід', media: 'Фото',
};

// ——— Writing ———

export interface AuditEvent {
  /** Who did it. Null = nobody signed in (a failed sign-in). */
  userId: number | null;
  /** Shown when there is no account behind the line — the login typed at a failed sign-in. */
  userName?: string;
  action: AuditAction;
  section: AuditSection;
  target?: string;
  targetId?: number | null;
  note?: string;
  changes?: AuditChange[];
  ip?: string;
}

export async function logAction(e: AuditEvent) {
  try {
    const db = getDb();
    let name = e.userName ?? '';
    if (!name && e.userId) name = (await db.select({ name: users.name }).from(users).where(eq(users.id, e.userId)).limit(1))[0]?.name ?? '';
    await db.insert(auditLog).values({
      createdAt: new Date(), userId: e.userId, userName: name.slice(0, 120), action: e.action, section: e.section,
      target: (e.target ?? '').slice(0, 255), targetId: e.targetId ?? null, note: (e.note ?? '').slice(0, 255),
      changes: e.changes ?? [], ip: (e.ip ?? '').slice(0, 45),
    });
  } catch (err) {
    console.error('Action journal: line not written', err);
  }
}

// ——— "Було → стало": comparing two versions of anything ———

/** Field names as an editor knows them. A key that is not here is shown as it is. */
const LABELS: Record<string, string> = {
  title: 'Назва', slug: 'Адреса сторінки', status: 'Стан', publishAt: 'Дата публікації', expiresAt: 'Діє до', links: 'Пов’язані',
  summary: 'Короткий опис', seoDescription: 'Опис для пошукових систем', seo: 'SEO', 'seo.title': 'Назва для пошукових систем',
  'seo.h1': 'Заголовок сторінки (H1)', 'seo.noindex': 'Не показувати в пошуку', 'seo.description': 'Опис для пошукових систем',
  menuTitle: 'Назва в меню', facts: 'Факти', featured: 'Виділено', category: 'Категорія', keywords: 'Ключові слова',
  locations: 'Адреси центру', cover: 'Обкладинка', photo: 'Фото', prices: 'Ціни', priceNote: 'Примітка до цін', faq: 'Запитання',
  q: 'запитання', a: 'відповідь', intro: 'Вступ', sections: 'Текст', blocks: 'абзаци', kind: 'вид розділу', level: 'рівень',
  x: 'текст', t: 'вид', l: 'рівень заголовка', items: 'пункти', ordered: 'нумерований', src: 'фото', alt: 'опис фото', caption: 'підпис',
  label: 'підпис', href: 'посилання', rows: 'рядки', name: 'назва', price: 'ціна', note: 'примітка',
  specialty: 'Спеціальність', group: 'Група лікарів', experience: 'Досвід', years: 'років', over: 'понад',
  education: 'Освіта', schedule: 'Графік прийому', days: 'дні', published: 'Дата новини', categoryId: 'Рубрика',
  service: 'Послуга', afterEnd: 'Після завершення', inFooter: 'Посилання внизу сайту', order: 'Порядок у списку', key: 'Перша адреса',
  home: 'Головна сторінка', about: 'Про центр', head: 'Шапка сторінки', lead: 'підзаголовок', extra: 'додатковий текст', text: 'текст', show: 'показувати',
  phones: 'Телефони', main: 'основний', second: 'другий', viber: 'Viber', ct: 'КТ', emails: 'Електронна пошта', privacy: 'для питань про дані',
  social: 'Соцмережі', instagram: 'Instagram', facebook: 'Facebook', analytics: 'Лічильники', gtm: 'Google Tag Manager', ga4: 'Google Analytics', ads: 'Google Ads',
  street: 'адреса', hours: 'години роботи', mapQuery: 'пошук на карті', number: 'номер',
  recipients: 'Кому надсилати заявки', showDoctor: 'Поле «Лікар»', showComment: 'Поле «Коментар»', phoneHint: 'Підказка до телефону',
  commentHint: 'Підказка до коментаря', successText: 'Текст після надсилання', getcall: 'Віджет GetCall', calltracking: 'Віджет Call Tracking',
  role: 'Роль', login: 'Логін', blocked: 'Заблоковано', password: 'Пароль',
};
/** Containers that only add noise to the name of a field. */
const SILENT = new Set(['data', 'content']);
/** Values that must never reach the journal: only "changed" is recorded. */
const SECRET = /secret|password|token/i;

const MAX_CHANGES = 80;
const MAX_TEXT = 600;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isEmpty = (v: unknown): boolean =>
  v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && v.every(isEmpty)) || (isObject(v) && Object.values(v).every(isEmpty));
const isFlat = (v: unknown[]) => v.every((x) => !isObject(x) && !Array.isArray(x));

function text(v: unknown): string {
  if (isEmpty(v)) return '';
  if (v === true) return 'так';
  if (Array.isArray(v)) return v.map(text).filter(Boolean).join(', ');
  const s = typeof v === 'string' ? v : isObject(v) ? JSON.stringify(v) : String(v);
  return s.length > MAX_TEXT ? `${s.slice(0, MAX_TEXT)}…` : s;
}

function label(path: (string | number)[]) {
  const parts: string[] = [];
  path.forEach((p, i) => {
    if (typeof p === 'number') return void parts.push(`№ ${p + 1}`);
    if (SILENT.has(p)) return;
    const prev = path[i - 1];
    parts.push(LABELS[typeof prev === 'string' ? `${prev}.${p}` : ''] ?? LABELS[p] ?? p);
  });
  return parts.join(' › ') || 'Значення';
}

function walk(path: (string | number)[], a: unknown, b: unknown, out: AuditChange[]) {
  if (isEmpty(a) && isEmpty(b)) return;
  if ((isObject(a) || isEmpty(a)) && (isObject(b) || isEmpty(b)) && (isObject(a) || isObject(b))) {
    const x = isObject(a) ? a : {}, y = isObject(b) ? b : {};
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk([...path, k], x[k], y[k], out);
    return;
  }
  const lists = (Array.isArray(a) || isEmpty(a)) && (Array.isArray(b) || isEmpty(b)) && (Array.isArray(a) || Array.isArray(b));
  if (lists) {
    const x = Array.isArray(a) ? a : [], y = Array.isArray(b) ? b : [];
    // A list of plain values (key words, days, education) reads best as one line.
    if (!(isFlat(x) && isFlat(y))) {
      for (let i = 0; i < Math.max(x.length, y.length); i++) walk([...path, i], x[i], y[i], out);
      return;
    }
  }
  const before = text(a), after = text(b);
  if (before === after) return;
  const last = path.at(-1);
  if (typeof last === 'string' && SECRET.test(last)) out.push({ field: label(path), before: '', after: after ? 'змінено' : 'прибрано' });
  else out.push({ field: label(path), before, after });
}

/** Fields that differ between two versions, as lines a person can read. */
export function diff(before: unknown, after: unknown): AuditChange[] {
  const out: AuditChange[] = [];
  walk([], before, after, out);
  if (out.length <= MAX_CHANGES) return out;
  return [...out.slice(0, MAX_CHANGES), { field: 'Інші зміни', before: '', after: `ще ${out.length - MAX_CHANGES}` }];
}

// ——— Reading (the "Журнал" page) ———

export interface AuditFilter { userId?: number; section?: string; from?: Date | null; to?: Date | null }

export async function listActions(filter: AuditFilter, page: number, perPage: number) {
  const where: SQL[] = [];
  if (filter.userId) where.push(eq(auditLog.userId, filter.userId));
  if (filter.section) where.push(eq(auditLog.section, filter.section));
  if (filter.from) where.push(gte(auditLog.createdAt, filter.from));
  if (filter.to) where.push(lt(auditLog.createdAt, filter.to));
  const cond = where.length ? and(...where) : undefined;
  const db = getDb();
  const [[{ total }], rows] = await Promise.all([
    db.select({ total: count() }).from(auditLog).where(cond),
    db.select().from(auditLog).where(cond).orderBy(desc(auditLog.id)).limit(perPage).offset((page - 1) * perPage),
  ]);
  return { total, rows };
}
