/** Receives the booking form: JSON from the script, or an ordinary form post when scripts are off. */
import type { APIRoute } from 'astro';
import { handleBooking } from '@/server/booking';

export const prerender = false;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

export const POST: APIRoute = async ({ request, url, clientAddress, redirect }) => {
  // Only our own pages may post here.
  const origin = request.headers.get('origin');
  if (origin && URL.canParse(origin) && new URL(origin).host !== url.host) return json(403, { ok: false });

  const isJson = (request.headers.get('content-type') ?? '').includes('application/json');
  let input: Record<string, unknown>;
  try {
    input = isJson ? await request.json() : Object.fromEntries(await request.formData());
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('shape');
  } catch {
    return json(400, { ok: false, message: 'Не вдалося прочитати форму. Оновіть сторінку й спробуйте ще раз.' });
  }

  let ip = 'unknown';
  try { ip = clientAddress; } catch { /* not available */ }
  const reply = await handleBooking(input, ip);
  if (isJson) return json(reply.status, reply.body);
  // Without scripts the visitor lands back on the booking page with the outcome.
  const outcome = reply.body.ok ? (reply.body.demo ? 'demo' : 'sent') : reply.status === 422 ? 'check' : 'failed';
  return redirect(`/appointment/?result=${outcome}#form`, 303);
};

export const ALL: APIRoute = () => json(405, { ok: false });
