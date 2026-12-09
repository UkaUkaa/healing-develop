/** What the first admin page shows: the publication calendar and what is still not filled in. */
import { ne } from 'drizzle-orm';
import { entries, getDb, serviceDoctors, type EntryType } from './db';

const KYIV = 'Europe/Kyiv';
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: KYIV });
const dayNumber = new Intl.DateTimeFormat('uk-UA', { timeZone: KYIV, day: 'numeric' });
const monthShort = new Intl.DateTimeFormat('uk-UA', { timeZone: KYIV, month: 'short' });
const weekday = new Intl.DateTimeFormat('uk-UA', { timeZone: KYIV, weekday: 'long' });
const clock = new Intl.DateTimeFormat('uk-UA', { timeZone: KYIV, hour: '2-digit', minute: '2-digit' });

export interface CalendarEvent {
  id: number;
  type: EntryType;
  title: string;
  /** "start": the entry appears on the site; "end": a promo finishes. */
  kind: 'start' | 'end';
  time: string;
  /** A finished promo that stays on the site, marked as finished. */
  stays: boolean;
}
export interface CalendarDay {
  key: string;
  day: string;
  month: string;
  /** "сьогодні", "завтра" or the day of the week. */
  label: string;
  events: CalendarEvent[];
}
export interface Gap {
  id: string;
  /** "Лікарі без фото" */
  label: string;
  /** Why it matters, in one phrase. */
  hint: string;
  /** How many entries were checked. */
  of: number;
  items: { id: number; type: EntryType; title: string }[];
}

type Data = {
  photo?: string | null; cover?: string | null; summary?: string; afterEnd?: string;
  content?: { cover?: string | null; prices?: { items?: { name?: string }[] }[] };
};

export async function dashboard(now = new Date()) {
  const db = getDb();
  const [all, links] = await Promise.all([
    db.select({
      id: entries.id, type: entries.type, title: entries.title, status: entries.status,
      publishAt: entries.publishAt, expiresAt: entries.expiresAt, data: entries.data,
    }).from(entries).where(ne(entries.status, 'draft')),
    db.select().from(serviceDoctors),
  ]);

  // ——— Calendar: everything that will change on the site by itself ———
  const events: (CalendarEvent & { at: Date })[] = [];
  for (const e of all) {
    if (e.status !== 'published') continue;
    const base = { id: e.id, type: e.type, title: e.title, stays: false };
    if (e.publishAt && e.publishAt > now) events.push({ ...base, kind: 'start', at: e.publishAt, time: clock.format(e.publishAt) });
    if (e.expiresAt && e.expiresAt > now) {
      events.push({ ...base, kind: 'end', at: e.expiresAt, time: clock.format(e.expiresAt), stays: (e.data as Data).afterEnd === 'show' });
    }
  }
  events.sort((a, b) => a.at.getTime() - b.at.getTime());
  const today = dayKey.format(now);
  const tomorrow = dayKey.format(new Date(now.getTime() + 86_400_000));
  const days: CalendarDay[] = [];
  for (const { at, ...event } of events) {
    const key = dayKey.format(at);
    let day = days.at(-1);
    if (day?.key !== key) {
      day = {
        key, day: dayNumber.format(at), month: monthShort.format(at).replace('.', ''),
        label: key === today ? 'сьогодні' : key === tomorrow ? 'завтра' : weekday.format(at), events: [],
      };
      days.push(day);
    }
    day.events.push(event);
  }

  // ——— Completeness: only what visitors see now or will see on a set date ———
  const live = all.filter((e) => e.status === 'published' && !(e.expiresAt && e.expiresAt <= now));
  const of = (type: EntryType) => live.filter((e) => e.type === type);
  const doctors = of('doctor'), services = of('service'), news = of('news'), promos = of('promo');
  const linkedDoctors = new Set(links.map((l) => l.doctorId));
  const linkedServices = new Set(links.map((l) => l.serviceId));
  const d = (e: { data: unknown }) => (e.data ?? {}) as Data;
  const gap = (id: string, label: string, hint: string, list: typeof live, missing: (e: (typeof live)[number]) => boolean): Gap => ({
    id, label, hint, of: list.length,
    items: list.filter(missing).map((e) => ({ id: e.id, type: e.type, title: e.title })).sort((a, b) => a.title.localeCompare(b.title, 'uk')),
  });
  const gaps: Gap[] = [
    gap('doctor-photo', 'Лікарі без фото', 'У списку лікарів і на сторінці лікаря немає портрета.', doctors, (e) => !d(e).photo),
    gap('doctor-summary', 'Лікарі без короткого опису', 'Опис видно на сторінці лікаря та в пошуку.', doctors, (e) => !d(e).summary?.trim()),
    gap('doctor-services', 'Лікарі без послуг', 'Лікаря не видно на сторінках послуг.', doctors, (e) => !linkedDoctors.has(e.id)),
    gap('service-prices', 'Послуги без цін', 'На сторінці послуги немає прайсу.', services, (e) => !d(e).content?.prices?.some((g) => g.items?.some((i) => i.name?.trim()))),
    gap('service-doctors', 'Послуги без лікарів', 'На сторінці послуги немає до кого записатися.', services, (e) => !linkedServices.has(e.id)),
    gap('news-cover', 'Новини без обкладинки', 'У списку новин замість фото стоїть заглушка.', news, (e) => !d(e).cover),
    gap('promo-cover', 'Акції без обкладинки', 'У списку акцій немає зображення.', promos, (e) => !d(e).cover),
  ].filter((g) => g.of > 0);

  return { days, gaps };
}
