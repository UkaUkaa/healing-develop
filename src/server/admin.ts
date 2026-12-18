/** Small helpers shared by admin pages: labels, dates, form values. */
import type { EntryType, Role, Status } from './db';

export const STATUS_LABEL: Record<Status, string> = {
  published: 'На сайті',
  hidden: 'Приховано',
  draft: 'Чернетка',
};
export const STATUS_HINT: Record<Status, string> = {
  published: 'Сторінку бачать усі відвідувачі.',
  hidden: 'Сторінку тимчасово прибрано з сайту. Дані збережено.',
  draft: 'Ще готується, на сайті не показується.',
};
export const ROLE_LABEL: Record<Role, string> = { admin: 'Адміністратор', editor: 'Редактор' };
export const ROLE_HINT: Record<Role, string> = {
  admin: 'Повний доступ: вміст, користувачі та технічні налаштування.',
  editor: 'Редагує вміст сайту. Не бачить користувачів і технічних налаштувань, не видаляє сторінки назавжди.',
};
export const TYPE_LABEL: Record<EntryType, string> = {
  doctor: 'Лікар', service: 'Послуга', news: 'Новина', promo: 'Акція', page: 'Сторінка',
};
export const TYPE_PATH: Partial<Record<EntryType, string>> = { doctor: '/admin/doctors/', service: '/admin/services/', news: '/admin/news/', promo: '/admin/promos/', page: '/admin/pages/' };

const KYIV = 'Europe/Kyiv';
const dateTime = new Intl.DateTimeFormat('uk-UA', { timeZone: KYIV, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const dateTimeYear = new Intl.DateTimeFormat('uk-UA', { timeZone: KYIV, day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: KYIV });

/** "сьогодні о 14:05", "вчора о 09:30", "3 грудня о 11:00" — always Kyiv time. */
export function formatWhen(date: Date | null | undefined) {
  if (!date) return '—';
  const now = new Date();
  const time = new Intl.DateTimeFormat('uk-UA', { timeZone: KYIV, hour: '2-digit', minute: '2-digit' }).format(date);
  if (dayKey.format(date) === dayKey.format(now)) return `сьогодні о ${time}`;
  if (dayKey.format(date) === dayKey.format(new Date(now.getTime() - 86_400_000))) return `вчора о ${time}`;
  const sameYear = date.getUTCFullYear() === now.getUTCFullYear();
  return (sameYear ? dateTime : dateTimeYear).format(date).replace(',', ' о').replace(' р. о', ' о');
}

export const str = (form: FormData, key: string, max = 500) => String(form.get(key) ?? '').trim().slice(0, max);
export const ints = (form: FormData, key: string) => form.getAll(key).map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0);

export function pluralUk(n: number, forms: [string, string, string]) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return forms[0];
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return forms[1];
  return forms[2];
}

/** Offset of Kyiv from UTC at a given moment, in minutes (120 in winter, 180 in summer). */
function kyivOffset(at: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: KYIV, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(at).map((x) => [x.type, Number(x.value)]));
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at.getTime()) / 60_000;
}

/** Value of <input type="datetime-local"> typed in Kyiv time ("2026-12-24T10:00") → moment in UTC. */
export function kyivInputToDate(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(value.trim());
  if (!m) return null;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0));
  // Two passes handle the days when the clocks change.
  let at = new Date(wall - kyivOffset(new Date(wall)) * 60_000);
  at = new Date(wall - kyivOffset(at) * 60_000);
  return Number.isNaN(at.getTime()) ? null : at;
}

/** Moment in UTC → value for <input type="datetime-local"> (or "date") in Kyiv time. */
export function dateToKyivInput(date: Date | null | undefined, withTime = true) {
  if (!date) return '';
  const local = new Date(date.getTime() + kyivOffset(date) * 60_000).toISOString();
  return withTime ? local.slice(0, 16) : local.slice(0, 10);
}

/** What an editor needs to know about visibility, in one phrase. */
export function visibility(e: { status: Status; publishAt: Date | null; expiresAt: Date | null }, now = new Date()) {
  if (e.status === 'draft') return { key: 'draft', label: 'Чернетка' };
  if (e.status === 'hidden') return { key: 'hidden', label: 'Приховано' };
  if (e.expiresAt && e.expiresAt <= now) return { key: 'ended', label: 'Завершилась' };
  if (e.publishAt && e.publishAt > now) return { key: 'scheduled', label: `Вийде ${formatWhen(e.publishAt)}` };
  return { key: 'published', label: 'На сайті' };
}
