/** Photo upload from the text editor. Under /admin, so the middleware lets only signed-in users in. */
import type { APIRoute } from 'astro';
import { saveUpload } from '@/server/uploads';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  let file: FormDataEntryValue | null = null;
  try { file = (await request.formData()).get('file'); } catch { /* handled below */ }
  if (!(file instanceof File) || file.size === 0) return json({ ok: false, error: 'Файл не отримано. Спробуйте ще раз.' }, 400);
  const res = await saveUpload(file);
  return json(res, res.ok ? 200 : 400);
};
