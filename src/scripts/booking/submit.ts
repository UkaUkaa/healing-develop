/**
 * Booking transport adapter — the only place that knows how a request leaves the browser.
 *
 * Demo mode (default, PUBLIC_BOOKING_ENDPOINT empty): nothing is sent or stored; we only simulate latency.
 * Production: set PUBLIC_BOOKING_ENDPOINT (e.g. /api/booking.php, a CRM webhook) and rebuild.
 * The endpoint receives JSON `BookingPayload` and must answer 2xx (optionally `{ ok: true }`).
 */

export interface BookingPayload {
  name: string;
  phone: string; // normalised: +380XXXXXXXXX
  service: string; // slug or "unsure"
  serviceTitle: string;
  doctor?: string;
  doctorName?: string;
  comment?: string;
  page: string;
  source?: string;
}

export type BookingResult = { ok: true; demo: boolean } | { ok: false; message: string };

const ENDPOINT: string = import.meta.env.PUBLIC_BOOKING_ENDPOINT ?? '';

export async function submitBooking(payload: BookingPayload): Promise<BookingResult> {
  if (!ENDPOINT) {
    // Demo: simulate a network round-trip. The payload is intentionally discarded.
    await new Promise((r) => setTimeout(r, 900));
    return { ok: true, demo: true };
  }

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { ok: false, message: 'Сервер не прийняв заявку. Спробуйте ще раз або зателефонуйте нам.' };
    return { ok: true, demo: false };
  } catch {
    return { ok: false, message: 'Немає з’єднання. Перевірте інтернет або зателефонуйте нам.' };
  }
}
