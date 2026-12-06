/**
 * Disk cache for resized images (/_image). Without it every visitor would make the server
 * resize the same photo again. The address already contains the source file's hash and the
 * requested size, so a cached file never goes stale.
 */
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

const DIR = process.env.IMAGE_CACHE_DIR || path.join(process.cwd(), '.cache', 'images');
/** Upper bound for cached files, so made-up sizes in the address cannot fill the disk. */
const MAX_FILES = 20_000;
const HEADERS = { 'Cache-Control': 'public, max-age=31536000, immutable' };

export async function cachedImage(url: URL, render: () => Promise<Response>): Promise<Response> {
  const key = createHash('sha256').update(url.search).digest('hex');
  const file = path.join(DIR, key);
  try {
    const [body, type] = await Promise.all([readFile(file), readFile(`${file}.type`, 'utf8')]);
    return new Response(new Uint8Array(body), { headers: { ...HEADERS, 'Content-Type': type } });
  } catch { /* not cached yet */ }

  const response = await render();
  const type = response.headers.get('Content-Type') ?? '';
  if (!response.ok || !type.startsWith('image/')) return response;

  const body = new Uint8Array(await response.arrayBuffer());
  try {
    await mkdir(DIR, { recursive: true });
    if ((await readdir(DIR)).length >= MAX_FILES) throw new Error('image cache is full');
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(tmp, body);
    await rename(tmp, file);
    await writeFile(`${file}.type`, type);
  } catch { /* a read-only disk must not break the page */ }
  return new Response(body, { headers: { ...HEADERS, 'Content-Type': type } });
}
