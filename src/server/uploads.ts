/**
 * Photos uploaded in the admin panel.
 *
 * Every upload is re-encoded to WebP (max 2400 px on the long side, orientation fixed, metadata
 * such as GPS removed) and stored as "<random id>-<width>x<height>.webp" in UPLOADS_DIR.
 * The folder lives outside the build so a new deploy never touches it.
 * The file name is the whole reference: entries keep it in the same field where the demo
 * kept a file name from src/assets, and src/lib/content.ts turns it into an image the
 * existing components already know how to render.
 */
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

export const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(process.cwd(), 'uploads');
export const MEDIA_FILE = /^[a-z0-9]{16}-\d{1,5}x\d{1,5}\.webp$/;
const MAX_BYTES = 15 * 1024 * 1024;
const MAX_SIDE = 2400;

export type UploadResult = { ok: true; file: string } | { ok: false; error: string };

export async function saveUpload(file: File): Promise<UploadResult> {
  if (file.size > MAX_BYTES) return { ok: false, error: 'Фото завелике. Оберіть файл до 15 МБ.' };
  try {
    const { data, info } = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 80_000_000 })
      .rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer({ resolveWithObject: true });
    const name = `${randomBytes(8).toString('hex')}-${info.width}x${info.height}.webp`;
    await mkdir(UPLOADS_DIR, { recursive: true });
    await writeFile(path.join(UPLOADS_DIR, name), data);
    return { ok: true, file: name };
  } catch {
    return { ok: false, error: 'Не вдалося прочитати файл. Підходять фото JPG, PNG або WebP.' };
  }
}

/**
 * Reads an image field of an editor form: a new file replaces the photo, the "remove" box clears it,
 * otherwise the current one stays.
 */
export async function readImageField(form: FormData, name: string, current: string | null | undefined): Promise<UploadResult | { ok: true; file: string | null }> {
  const file = form.get(name);
  if (file instanceof File && file.size > 0) return saveUpload(file);
  if (form.get(`${name}_remove`) === 'on') return { ok: true, file: null };
  return { ok: true, file: current ?? null };
}

export const readUpload = (name: string) => (MEDIA_FILE.test(name) ? readFile(path.join(UPLOADS_DIR, name)) : Promise.reject(new Error('bad name')));

const FORMATS = { webp: 'image/webp', avif: 'image/avif', jpeg: 'image/jpeg', jpg: 'image/jpeg', png: 'image/png' } as const;

/** Resized version of an uploaded photo for /_image?href=/media/…&w=…&h=…&f=… */
export async function renderUpload(url: URL): Promise<Response> {
  const q = url.searchParams;
  const name = (q.get('href') ?? '').replace(/^\/media\//, '');
  const format = (q.get('f') ?? 'webp') as keyof typeof FORMATS;
  const side = (key: string) => { const n = Number(q.get(key)); return Number.isInteger(n) && n > 0 && n <= 4000 ? n : undefined; };
  const width = side('w'), height = side('h');
  if (!(format in FORMATS)) return new Response('Bad Request', { status: 400 });
  try {
    const fit = q.get('fit');
    const image = sharp(await readUpload(name));
    // Same rule as Astro's own image service: without an explicit fit only one side is used.
    if (fit && width && height) image.resize({ width, height, fit: fit === 'contain' ? 'contain' : fit === 'fill' ? 'fill' : 'cover', withoutEnlargement: true });
    else if (width) image.resize({ width, withoutEnlargement: true });
    else if (height) image.resize({ height, withoutEnlargement: true });
    const quality = Math.min(Math.max(Number(q.get('q')) || 80, 30), 95);
    const out = await image.toFormat(format === 'jpg' ? 'jpeg' : format, { quality }).toBuffer();
    return new Response(new Uint8Array(out), { headers: { 'Content-Type': FORMATS[format] } });
  } catch {
    return new Response('Not Found', { status: 404 });
  }
}
