/**
 * Booking transport — the only place that knows how a request leaves the browser.
 * The site's own server (src/pages/api/booking.ts) checks the request again and passes it on by e-mail.
 * It answers `demo: true` when mail is not set up there: nothing was sent, and the form says so.
 */

export interface BookingPayload {
  name: string;
  phone: string; // normalised: +380XXXXXXXXX
  service: string; // slug or "unsure"
  doctor?: string;
  comment?: string;
  consent: boolean;
  page: string;
  source?: string;
  /** Hidden field that only robots fill in. */
  website?: string;
  /** Answers to the extra fields set in the admin panel. */
  [extra: `extra_${number}`]: string;
}

export type BookingResult =
  | { ok: true; demo: boolean }
  | { ok: false; message: string; errors?: Record<string, string> };

const ENDPOINT = '/api/booking/';
const FALLBACK = 'Не вдалося надіслати заявку. Спробуйте ще раз або зателефонуйте нам.';

export async function submitBooking(payload: BookingPayload): Promise<BookingResult> {
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await res.json().catch(() => null) as { ok?: boolean; demo?: boolean; message?: string; errors?: Record<string, string> } | null;
    if (res.ok && body?.ok) return { ok: true, demo: Boolean(body.demo) };
    return { ok: false, message: body?.message || FALLBACK, errors: body?.errors };
  } catch {
    return { ok: false, message: 'Немає з’єднання. Перевірте інтернет або зателефонуйте нам.' };
  }
}
