import type { APIRoute } from 'astro';
import { readUpload } from '@/server/uploads';

// The name is unique for every upload, so both the browser and Netlify's CDN may keep the file for good.
const CACHE = { 'Cache-Control': 'public, max-age=31536000, immutable', 'Netlify-CDN-Cache-Control': 'public, max-age=31536000, immutable, durable' };

/** Original (already optimised) uploaded photo — used for social previews and structured data. */
export const GET: APIRoute = async ({ params }) => {
  try {
    const body = await readUpload(`${params.file}.webp`);
    return new Response(new Uint8Array(body), { headers: { 'Content-Type': 'image/webp', ...CACHE } });
  } catch {
    return new Response('Not Found', { status: 404 });
  }
};
