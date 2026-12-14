/** Settings groups stored in the `settings` table. */
import { eq } from 'drizzle-orm';
import { getDb, settings } from './db';
import { invalidateContent } from './store';
import { diff, logAction } from './audit';
import { EXTRA_FIELD_TYPES, MAX_EXTRA_FIELDS, mergeBooking, type BookingExtraField, type BookingSettings } from '@/lib/content';
import { list } from './home';

export async function readBookingSettings(): Promise<BookingSettings> {
  const [row] = await getDb().select().from(settings).where(eq(settings.key, 'booking')).limit(1);
  return mergeBooking(row?.value as Partial<BookingSettings> | undefined);
}

/** The extra fields as the list editor of "Форма запису" holds them: every value a text. */
export const fieldsToList = (fields: BookingExtraField[]) => fields.map((f) => ({
  label: f.label, type: f.type === 'text' ? '' : f.type, options: f.options.join('\n'), required: f.required ? 'yes' : '', hint: f.hint,
}));

/** Reads the extra fields typed in the admin panel. `problem` names the first one that cannot work as it is. */
export function readExtraFields(form: FormData, name: string): { fields: BookingExtraField[]; problem?: string } {
  let problem: string | undefined;
  const fields = list(form, name, { label: 80, type: 10, options: 1500, required: 5, hint: 200 }, MAX_EXTRA_FIELDS).map((r): BookingExtraField => {
    const type = r.type === 'select' || r.type === 'check' ? r.type : 'text';
    const options = type === 'select' ? [...new Set(r.options.split(/\r?\n/).map((o) => o.trim().slice(0, 80)).filter(Boolean))].slice(0, 20) : [];
    if (!r.label) problem ??= 'У кожного додаткового поля має бути назва.';
    else if (type === 'select' && options.length < 2) problem ??= `Поле «${r.label}»: для вибору зі списку вкажіть щонайменше два варіанти, кожен з нового рядка.`;
    return { label: r.label, type, options, required: r.required === 'yes', hint: r.hint };
  });
  return { fields, problem };
}

/** Settings as the journal shows them: field types in words. */
const bookingView = (v: BookingSettings) => ({
  ...v, fields: v.fields.map((f) => ({ ...f, type: EXTRA_FIELD_TYPES[f.type] })),
});

export async function saveBookingSettings(value: BookingSettings, userId: number) {
  const now = new Date();
  const was = await readBookingSettings();
  await getDb().insert(settings).values({ key: 'booking', value: { ...value }, updatedAt: now, updatedBy: userId })
    .onDuplicateKeyUpdate({ set: { value: { ...value }, updatedAt: now, updatedBy: userId } });
  invalidateContent();
  const changes = diff(bookingView(was), bookingView(value));
  await logAction({ userId, action: 'update', section: 'booking', note: changes.length ? '' : 'Збережено без змін', changes });
}

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i;
/** "a@x.ua, b@y.ua" or one per line → clean list; `bad` is the first thing that is not an address. */
export function parseEmails(raw: string): { list: string[]; bad?: string } {
  const parts = raw.split(/[\s,;]+/).map((p) => p.trim().toLowerCase()).filter(Boolean);
  const bad = parts.find((p) => !EMAIL.test(p) || p.length > 120);
  return { list: [...new Set(parts)].slice(0, 5), bad };
}
