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
export type AuditSection = 'doctor' | 'service' | 'news' | 'promo' | 'page' | 'category' | 'doctor-group' | 'settings' | 'booking' | 'binotel' | 'redirect' | 'user' | 'auth' | 'media';

export const ACTION_LABEL: Record<AuditAction, string> = {
  create: 'Створено', update: 'Змінено', delete: 'Видалено', restore: 'Відновлено з історії', import: 'Імпортовано',
  upload: 'Завантажено', login: 'Вхід до адмінпанелі', 'login-failed': 'Невдала спроба входу', logout: 'Вихід з адмінпанелі',
};
/** What the action was done to, in the form that follows the verb: "Змінено послугу". */
export const SECTION_NOUN: Record<AuditSection, string> = {
  doctor: 'лікаря', service: 'послугу', news: 'новину', promo: 'акцію', page: 'сторінку', category: 'категорії послуг', 'doctor-group': 'напрями лікарів', settings: 'налаштування сайту',
  booking: 'форму запису', binotel: 'налаштування Binotel', redirect: 'перенаправлення', user: 'користувача', auth: '', media: 'фото',
};
/** Names of the sections in the filter. */
export const SECTION_LABEL: Record<AuditSection, string> = {
  service: 'Послуги', doctor: 'Лікарі', news: 'Новини', promo: 'Акції', page: 'Сторінки', category: 'Категорії послуг', 'doctor-group': 'Напрями лікарів', settings: 'Налаштування сайту',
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
//
// The journal must show what a person changed, in the words the editor uses — not how the data is stored.
// So: fields the editor never shows are left out, lists are matched item to item (a paragraph added in the
// middle is one line, not a shift of everything after it), and a thing with no value reads as "—".

/** Field names as an editor knows them. A key that is not here is shown as it is. */
const LABELS: Record<string, string> = {
  title: 'Назва', slug: 'Адреса сторінки', status: 'Стан', publishAt: 'Дата публікації', expiresAt: 'Діє до',
  summary: 'Короткий опис', seoDescription: 'Опис для пошукових систем', seo: 'Пошукові системи', 'seo.title': 'назва',
  'seo.h1': 'заголовок сторінки (H1)', 'seo.noindex': 'не показувати в пошуку',
  menuTitle: 'Назва в меню', facts: 'Факти', featured: 'Показувати серед головних', category: 'Категорія', keywords: 'Ключові слова для пошуку',
  locations: 'Адреси центру', cover: 'Обкладинка', photo: 'Фото', prices: 'Ціни', priceNote: 'Примітка до цін', faq: 'Запитання',
  body: 'Текст', label: 'напис', href: 'посилання', name: 'назва', note: 'примітка',
  specialty: 'Спеціальність', group: 'Група лікарів', experience: 'Досвід', education: 'Освіта', schedule: 'Графік прийому', days: 'дні',
  published: 'Дата новини', categoryId: 'Рубрика', service: 'Послуга', afterEnd: 'Після завершення', inFooter: 'Посилання внизу сайту',
  // Home page and "Про центр"
  home: 'Головна', 'home.about': 'Про центр', about: 'Про центр', head: 'Шапка сторінки', hero: 'Перший екран', directions: 'Напрями',
  diagnostics: 'Діагностика', guide: 'Підбір послуги', doctors: 'Лікарі', 'hero.doctors': 'лікарі на фото', kids: 'Дітям', how: 'Як записатися',
  reviews: 'Відгуки', news: 'Новини', booking: 'Запис на прийом', history: 'Історія', infra: 'Можливості центру', approach: 'Підхід',
  partner: 'Партнер', contacts: 'Контакти', kicker: 'рядок над заголовком', lead: 'вступ', 'head.extra': 'додатковий текст', extra: 'додаткові телефони', text: 'текст',
  chips: 'швидкі посилання', cta: 'напис на кнопці', phoneNote: 'підпис під телефоном', items: 'пункти', k: 'заголовок', t: 'заголовок',
  d: 'текст', v: 'значення', units: 'апарати', tag: 'позначка на фото', specs: 'характеристики', where: 'де розташований',
  more: 'інші обстеження', list: 'список', image: 'фото', caption: 'підпис під фото', points: 'переваги', steps: 'кроки',
  columns: 'колонки', faces: 'лікарі на фото', icon: 'значок', alt: 'опис фото', show: 'показувати на сторінці',
  // Settings
  phones: 'Телефони', main: 'основний', second: 'другий', viber: 'Viber', ct: 'КТ', emails: 'Електронна пошта', privacy: 'для питань про дані',
  social: 'Соцмережі', instagram: 'Instagram', facebook: 'Facebook', analytics: 'Лічильники', gtm: 'Google Tag Manager', ga4: 'Google Analytics', ads: 'Google Ads', adsBooking: 'Конверсія Ads «Заявка»', adsPhone: 'Конверсія Ads «Дзвінок»',
  street: 'адреса', hours: 'години роботи', mapQuery: 'пошук на карті', number: 'номер',
  recipients: 'Кому надсилати заявки', showDoctor: 'Поле «Лікар»', showComment: 'Поле «Коментар»', phoneHint: 'Підказка до телефону',
  commentHint: 'Підказка до коментаря', labels: 'Назви полів', 'labels.name': 'ім’я', 'labels.phone': 'телефон', 'labels.service': 'напрям',
  'labels.doctor': 'лікар', 'labels.comment': 'коментар', fields: 'Додаткові поля', type: 'вид', options: 'варіанти', required: 'обов’язкове', hint: 'підказка', successText: 'Текст після надсилання', getcall: 'Віджет GetCall', calltracking: 'Віджет Call Tracking',
};
/** Containers that only add noise to the name of a field. */
const SILENT = new Set(['data', 'content']);
/**
 * Not shown in any editor: where a page was imported from, how its text is stored, its place in a list.
 * They change on their own (a save tidies them), and a person reading the journal did not do that.
 */
const TECHNICAL = new Set(['source', 'sourceLead', 'sourceDateLabel', 'locationsMentioned', 'seoTitle', 'key', 'layout', 'related', 'system', 'order', 'kind', 'level']);
/** Values that must never reach the journal: only "changed" is recorded. */
const SECRET = /secret|password|token/i;
/** How the items of a list are counted in a field name; "№" for the rest. */
const UNIT: Record<string, string> = { fields: 'поле', body: 'блок', faq: 'запитання', steps: 'крок', columns: 'колонка', units: 'апарат' };

const MAX_CHANGES = 80;
const MAX_TEXT = 4000;
/** All texts of one journal line together; past this every value is cut short. */
const MAX_TOTAL = 60_000;

type Path = (string | number)[];
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Nothing to show: no value, an empty text, an empty list. `false` is a value ("ні"). */
const isEmpty = (v: unknown): boolean =>
  v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.every(isEmpty)) || (isObject(v) && Object.values(v).every(isEmpty));
/** Unset and switched off are the same thing to a reader. */
const isBlank = (v: unknown) => isEmpty(v) || v === false;

/** One value as text. A whole object (a list item that was added or removed) becomes its texts in a row. */
function text(v: unknown): string {
  if (isEmpty(v)) return '';
  if (v === true) return 'так';
  if (v === false) return 'ні';
  if (Array.isArray(v)) {
    const parts = v.map(text).filter(Boolean);
    const long = v.some((x) => isObject(x) || (typeof x === 'string' && x.length > 50));
    return parts.join(long ? '\n' : parts.some((x) => x.includes(',')) ? '; ' : ', ');
  }
  if (isObject(v)) return Object.entries(v).filter(([k, x]) => !TECHNICAL.has(k) && !isBlank(x)).map(([, x]) => text(x)).join(' · ');
  const s = String(v);
  return s.length > MAX_TEXT ? `${s.slice(0, MAX_TEXT)}…` : s;
}

function label(path: Path) {
  const parts: string[] = [];
  path.forEach((p, i) => {
    const prev = path[i - 1];
    if (typeof p === 'number') return void parts.push(`${UNIT[typeof prev === 'string' ? prev : ''] ?? '№'} ${p + 1}`);
    if (SILENT.has(p)) return;
    const named = LABELS[typeof prev === 'string' ? `${prev}.${p}` : ''] ?? (p === 'title' && parts.length ? 'заголовок' : LABELS[p]) ?? p;
    parts.push(parts.length ? named : named.charAt(0).toUpperCase() + named.slice(1));
  });
  return parts.join(' › ') || 'Значення';
}

/** Longest common subsequence of two lists of keys: pairs of positions that stay as they were. */
function common(a: string[], b: string[]): [number, number][] {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: [number, number][] = [];
  for (let i = 0, j = 0; i < n && j < m;) {
    if (a[i] === b[j]) out.push([i++, j++]);
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return out;
}

const words = (s: string) => new Set(s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2));
/** Share of common words — enough to tell an edited paragraph from a different one. */
function alike(a: unknown, b: unknown) {
  if (isObject(a) && isObject(b)) return 1;
  const x = words(text(a)), y = words(text(b));
  if (!x.size || !y.size) return text(a) === text(b) ? 1 : 0;
  let both = 0;
  for (const w of x) if (y.has(w)) both++;
  return both / Math.min(x.size, y.size);
}

function walkList(path: Path, a: unknown[], b: unknown[], out: AuditChange[]) {
  const key = (v: unknown) => JSON.stringify(v);
  const same = common(a.map(key), b.map(key));
  let i = 0, j = 0;
  for (const [mi, mj] of [...same, [a.length, b.length] as [number, number]]) {
    // Between two unchanged items: what was there (i…mi) and what is there now (j…mj).
    const gone = a.slice(i, mi).map((v, k) => ({ v, at: i + k, used: false }));
    let next = 0;
    for (let k = j; k < mj; k++) {
      // An item that looks like one of the old ones was edited; the rest are new.
      const match = gone.findIndex((g, at) => at >= next && !g.used && alike(g.v, b[k]) >= 0.4);
      if (match < 0) { walk([...path, k], undefined, b[k], out, true); continue; }
      for (const g of gone.slice(next, match)) { g.used = true; walk([...path, g.at], g.v, undefined, out, true); }
      gone[match].used = true;
      next = match + 1;
      walk([...path, k], gone[match].v, b[k], out);
    }
    for (const g of gone) if (!g.used) walk([...path, g.at], g.v, undefined, out, true);
    i = mi + 1; j = mj + 1;
  }
}

/** `whole`: one side does not exist (an added or removed list item) — show it as one line, not field by field. */
function walk(path: Path, a: unknown, b: unknown, out: AuditChange[], whole = false) {
  const last = path.at(-1);
  if (typeof last === 'string' && TECHNICAL.has(last)) return;
  if (isBlank(a) && isBlank(b)) return;
  if (!whole && (isObject(a) || isEmpty(a)) && (isObject(b) || isEmpty(b)) && (isObject(a) || isObject(b))) {
    const x = isObject(a) ? a : {}, y = isObject(b) ? b : {};
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk([...path, k], x[k], y[k], out);
    return;
  }
  if (!whole && (Array.isArray(a) || isEmpty(a)) && (Array.isArray(b) || isEmpty(b)) && (Array.isArray(a) || Array.isArray(b))) {
    const x = Array.isArray(a) ? a : [], y = Array.isArray(b) ? b : [];
    // A short list of plain values (key words, addresses) reads best as one line; anything longer goes item by item.
    const short = [...x, ...y].every((v) => !isObject(v) && !Array.isArray(v) && String(v ?? '').length <= 50 && !String(v ?? '').includes('\n')) && x.length <= 40 && y.length <= 40;
    if (!short) return walkList(path, x, y, out);
  }
  // A switch is "так" or "ні" on both sides, also when it was simply never set.
  const flag = typeof a === 'boolean' || typeof b === 'boolean';
  const before = flag ? (a ? 'так' : 'ні') : text(a), after = flag ? (b ? 'так' : 'ні') : text(b);
  if (before === after) return;
  if (typeof last === 'string' && SECRET.test(last)) out.push({ field: label(path), before: '', after: after ? 'змінено' : 'прибрано' });
  else out.push({ field: label(path), before, after });
}

/** Fields that differ between two versions, as lines a person can read. */
export function diff(before: unknown, after: unknown): AuditChange[] {
  let out: AuditChange[] = [];
  walk([], before, after, out);
  if (out.length > MAX_CHANGES) out = [...out.slice(0, MAX_CHANGES), { field: 'Інші зміни', before: '', after: `ще ${out.length - MAX_CHANGES}` }];
  const size = out.reduce((n, c) => n + c.before.length + c.after.length, 0);
  const cut = (s: string) => (s.length > 500 ? `${s.slice(0, 500)}…` : s);
  return size > MAX_TOTAL ? out.map((c) => ({ ...c, before: cut(c.before), after: cut(c.after) })) : out;
}

// ——— Showing a change: which words are different ———

export interface Piece { text: string; changed: boolean }

/** Unchanged stretches longer than this are folded, so the eye lands on the difference. */
const KEEP = 70;
function fold(pieces: Piece[]): Piece[] {
  return pieces.map((p, i) => {
    if (p.changed || p.text.length <= KEEP * 2 + 20) return p;
    const head = i === 0 ? '' : p.text.slice(0, KEEP), tail = i === pieces.length - 1 ? '' : p.text.slice(-KEEP);
    return { ...p, text: `${head} … ${tail}` };
  }).filter((p) => p.text);
}

/**
 * Two versions of a text → each cut into pieces, the differing words marked.
 * Nothing is marked when a side is empty or the texts have nothing in common: then the whole value is the change.
 */
export function wordDiff(before: string, after: string): { before: Piece[]; after: Piece[] } {
  const plain = { before: [{ text: before, changed: false }], after: [{ text: after, changed: false }] };
  if (!before || !after) return plain;
  // A price, a phone, a date: short enough to compare by eye, and half a number marked only confuses.
  if (before.length <= 30 && after.length <= 30) return plain;
  const a = before.split(/(\s+)/), b = after.split(/(\s+)/);
  if (a.length * b.length > 4_000_000) return plain;
  // "слово," and "слово" are the same word: a comma that appears because a list grew is not a change.
  const bare = (t: string) => t.replace(/[,;]+$/, '');
  const same = common(a.map(bare), b.map(bare));
  if (same.filter(([i]) => a[i].trim()).length === 0) return plain;
  const cut = (tokens: string[], side: 0 | 1) => {
    const other = side === 0 ? 1 : 0;
    const kept = new Set(same.map((p) => p[side]));
    // Places where only the other version has words: nothing to mark here, but the text around must stay
    // visible, so both columns show the same spot.
    const gaps = new Set<number>();
    let last = -1;
    for (const p of [...same, [a.length, b.length] as [number, number]]) {
      if (p[other] - last > 1) gaps.add(p[side]);
      last = p[other];
    }
    const out: Piece[] = [];
    tokens.forEach((t, i) => {
      if (gaps.has(i) && out.at(-1)?.changed !== true) out.push({ text: '', changed: true });
      // Spaces between two changed words belong to the change — one mark instead of a row of them.
      const changed = t.trim() ? !kept.has(i) : Boolean(out.at(-1)?.changed && out.at(-1)?.text) && i + 1 < tokens.length && !kept.has(i + 1);
      const tail = out.at(-1);
      if (tail && tail.changed === changed && (tail.text || !changed)) tail.text += t;
      else if (t) out.push({ text: t, changed });
    });
    if (gaps.has(tokens.length) && out.at(-1)?.changed === false) out.push({ text: '', changed: true });
    return fold(out);
  };
  return { before: cut(a, 0), after: cut(b, 1) };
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
