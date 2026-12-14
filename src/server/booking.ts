/**
 * Booking requests from the public form: checked here on the server, passed on by e-mail
 * and forgotten. Nothing personal is written to the database — the journal keeps only
 * the time and whether the request was delivered.
 */
import { desc, lt } from 'drizzle-orm';
import { formEvents, getDb } from './db';
import { mailError, mailReady, readMailConfig, sendMail } from './mail';
import { extraFieldName, getBookingSettings, getDoctor } from '@/lib/content';
import { serviceBySlug } from '@/data/services';
import { PHONES } from '@/data/site';

export interface BookingReply {
  status: number;
  body: { ok: boolean; demo?: boolean; message?: string; errors?: Record<string, string> };
}

const CALL = `Зателефонуйте нам: ${PHONES.main.display}.`;

// ——— Spam protection: no more than a few requests from one address, and a ceiling for everyone ———
const PER_IP = 5, IP_WINDOW = 10 * 60_000, GLOBAL = 120, GLOBAL_WINDOW = 60 * 60_000;
const hits = new Map<string, number[]>();
let recent: number[] = [];

function allowed(ip: string) {
  const now = Date.now();
  recent = recent.filter((t) => now - t < GLOBAL_WINDOW);
  const mine = (hits.get(ip) ?? []).filter((t) => now - t < IP_WINDOW);
  if (mine.length >= PER_IP || recent.length >= GLOBAL) { hits.set(ip, mine); return false; }
  mine.push(now); recent.push(now); hits.set(ip, mine);
  if (hits.size > 5000) for (const [k, v] of hits) if (v.every((t) => now - t >= IP_WINDOW)) hits.delete(k);
  return true;
}

const text = (v: unknown, max: number) =>
  String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max);
const oneLine = (v: string) => v.replace(/\s+/g, ' ');
const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

async function journal(ok: boolean, detail = '') {
  try {
    const db = getDb();
    const [res] = await db.insert(formEvents).values({ createdAt: new Date(), ok, detail: detail.slice(0, 255) });
    if (res.insertId % 50 === 0) await db.delete(formEvents).where(lt(formEvents.id, res.insertId - 500));
  } catch { /* the journal must never break a booking */ }
}

export const recentFormEvents = (limit = 15) => getDb().select().from(formEvents).orderBy(desc(formEvents.id)).limit(limit);

export async function handleBooking(input: Record<string, unknown>, ip: string): Promise<BookingReply> {
  // Hidden field people never see; whoever fills it is a robot. Answer "ok" so it does not retry.
  if (text(input.website, 200)) return { status: 200, body: { ok: true } };

  const cfg = getBookingSettings();
  const errors: Record<string, string> = {};

  const name = oneLine(text(input.name, 60));
  if (name.length < 2 || !/^[\p{L}\s'’ʼ.-]+$/u.test(name)) errors.name = 'Вкажіть ім’я — лише літери.';

  let digits = text(input.phone, 40).replace(/\D/g, '');
  digits = digits.startsWith('380') ? digits.slice(3) : digits.startsWith('38') ? digits.slice(2) : digits.replace(/^0/, '');
  if (digits.length !== 9) errors.phone = 'Номер неповний: потрібно 10 цифр, наприклад +38 (067) 123-45-67.';

  const serviceSlug = text(input.service, 160);
  const service = serviceSlug === 'unsure' ? undefined : serviceBySlug(serviceSlug);
  if (serviceSlug !== 'unsure' && !service) errors.service = 'Оберіть напрям або «Не знаю — допоможіть обрати».';

  // Extra questions from the admin panel: a text is cut to one line, a choice must be one of the list.
  const extras: [string, string][] = [];
  cfg.fields.forEach((field, i) => {
    const key = extraFieldName(i);
    const raw = input[key];
    let value = '';
    if (field.type === 'check') value = raw === true || raw === 'on' || raw === 'true' ? 'так' : '';
    else if (field.type === 'select') {
      value = text(raw, 80);
      if (value && !field.options.includes(value)) { errors[key] = 'Оберіть варіант зі списку.'; return; }
    } else value = oneLine(text(raw, 200));
    if (field.required && !value) errors[key] = field.type === 'check' ? 'Позначте, щоб продовжити.' : field.type === 'select' ? 'Оберіть варіант.' : 'Заповніть це поле.';
    else if (value) extras.push([field.label, value]);
  });

  const consent = input.consent === true || input.consent === 'on' || input.consent === 'true';
  if (!consent) errors.consent = 'Потрібна згода на обробку даних, щоб ми могли вам зателефонувати.';

  if (Object.keys(errors).length) return { status: 422, body: { ok: false, message: 'Перевірте, будь ласка, поля форми.', errors } };

  if (!allowed(ip)) return { status: 429, body: { ok: false, message: `Забагато заявок за короткий час. ${CALL}` } };

  // No mail settings on the server (local copy, demo): nothing is sent and the form says so.
  const mail = await readMailConfig();
  if (!mailReady(mail)) return { status: 200, body: { ok: true, demo: true } };

  if (!cfg.recipients.length) {
    await journal(false, 'Не вказано, кому надсилати заявки');
    return { status: 503, body: { ok: false, message: `Онлайн-запис тимчасово не працює. ${CALL}` } };
  }

  const doctor = cfg.showDoctor ? getDoctor(text(input.doctor, 160)) : undefined;
  const comment = cfg.showComment ? text(input.comment, 500) : '';
  const page = text(input.page, 200);
  const phone = `+380${digits}`;
  const serviceTitle = service?.title ?? 'Не знаю — допоможіть обрати';
  const when = new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', dateStyle: 'long', timeStyle: 'short' }).format(new Date());

  const rows: [string, string][] = [
    ['Ім’я', name], ['Телефон', phone], ['Напрям', serviceTitle],
    ...(doctor ? [['Лікар', doctor.name] as [string, string]] : []),
    ...extras,
    ...(comment ? [['Коментар', comment] as [string, string]] : []),
    ['Надіслано', `${when} (за Києвом)`],
    ...(page.startsWith('/') ? [['Зі сторінки', page] as [string, string]] : []),
  ];

  try {
    await sendMail({
      to: cfg.recipients,
      subject: oneLine(`Заявка з сайту: ${serviceTitle} — ${name}`).slice(0, 180),
      text: `Нова заявка на прийом із сайту.\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nЗаявка ніде на сайті не зберігається — це єдина копія.`,
      html: `<p>Нова заявка на прийом із сайту.</p><table cellpadding="6" style="border-collapse:collapse">${rows.map(([k, v]) =>
        `<tr><td style="color:#666;vertical-align:top">${esc(k)}</td><td><b>${k === 'Телефон' ? `<a href="tel:${esc(v)}">${esc(v)}</a>` : esc(v).replace(/\n/g, '<br>')}</b></td></tr>`).join('')}</table><p style="color:#666">Заявка ніде на сайті не зберігається — це єдина копія.</p>`,
    }, mail);
  } catch (e) {
    await journal(false, mailError(e));
    return { status: 502, body: { ok: false, message: `Не вдалося передати заявку. Спробуйте ще раз за хвилину або зателефонуйте: ${PHONES.main.display}.` } };
  }
  await journal(true);
  return { status: 200, body: { ok: true, demo: false } };
}

/** "Надіслати тестовий лист" in the admin panel. Returns an error text or null. */
export async function sendTestMail(to: string[]): Promise<string | null> {
  if (!mailReady(await readMailConfig())) return 'Спершу вкажіть поштову скриньку сайту, з якої надсилатимуться листи.';
  if (!to.length) return 'Спершу вкажіть і збережіть адресу отримувача.';
  try {
    await sendMail({ to, subject: 'Перевірка форми запису на сайті', text: 'Це тестовий лист із керування сайтом ХІЛІНГ. Якщо ви його бачите — заявки з форми запису надходитимуть на цю адресу.' });
    return null;
  } catch (e) {
    return `Лист не надіслано: ${mailError(e)}`;
  }
}
