import { defineMiddleware } from 'astro:middleware';
import { getSessionUser } from '@/server/auth';
import { ensureContent, findRedirect } from '@/server/store';
import { cachedImage } from '@/server/image-cache';
import { renderUpload } from '@/server/uploads';
import { INDEXING } from '@/data/site';
import { ON_NETLIFY } from '@/server/platform';
import { brotliCompress, constants, gzip } from 'node:zlib';
import { promisify } from 'node:util';

const brotli = promisify(brotliCompress);
const gz = promisify(gzip);
const COMPRESSIBLE = /^(text\/|application\/(json|xml|manifest\+json)|image\/svg\+xml)/;

/**
 * Pages carry their styles and icons inline, so the HTML is large (≈270 KB for the home page)
 * and shrinks about six times when compressed. Done here so it does not depend on the hosting proxy;
 * a proxy that compresses on its own leaves an already encoded response alone.
 */
async function compressed(request: Request, response: Response): Promise<Response> {
  const accepts = request.headers.get('accept-encoding') ?? '';
  const type = response.headers.get('content-type') ?? '';
  // Netlify compresses every response itself.
  if (ON_NETLIFY) return response;
  if (response.status !== 200 || !response.body || request.method !== 'GET') return response;
  if (response.headers.has('content-encoding') || !COMPRESSIBLE.test(type)) return response;
  const encoding = /\bbr\b/.test(accepts) ? 'br' : /\bgzip\b/.test(accepts) ? 'gzip' : null;
  if (!encoding) return response;
  const raw = Buffer.from(await response.arrayBuffer());
  const headers = new Headers(response.headers);
  headers.append('Vary', 'Accept-Encoding');
  if (raw.length < 1024) return new Response(raw, { status: 200, headers });
  const body = encoding === 'br'
    ? await brotli(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 5, [constants.BROTLI_PARAM_SIZE_HINT]: raw.length } })
    : await gz(raw);
  headers.set('Content-Encoding', encoding);
  headers.set('Content-Length', String(body.length));
  return new Response(new Uint8Array(body), { status: 200, headers });
}

const LOGIN = '/admin/login/';

export const onRequest = defineMiddleware(async (context, next) => {
  const path = context.url.pathname;

  if (path === '/_image' || path === '/_image/') {
    // Uploaded photos live outside the build, so they are resized here; everything else goes to Astro.
    const uploaded = context.url.searchParams.get('href')?.startsWith('/media/');
    return cachedImage(context.url, uploaded ? () => renderUpload(context.url) : next);
  }
  // Uploaded originals (/media/…) need no content and no session.
  if (path.startsWith('/media/')) return next();

  const reading = context.request.method === 'GET' || context.request.method === 'HEAD';
  // Pages live at addresses with a closing slash; files (robots.txt, table.csv) have none.
  const slashless = reading && !path.endsWith('/') && !path.split('/').at(-1)!.includes('.');

  // ——— Admin panel: signed-in users only ———
  if (path.startsWith('/admin')) {
    if (slashless) return context.redirect(`${path}/${context.url.search}`, 301);
    const user = await getSessionUser(context.cookies);
    context.locals.user = user;

    const onLogin = path === LOGIN;
    if (!user && !onLogin) return context.redirect(LOGIN);
    if (user && onLogin) return context.redirect('/admin/');

    const response = await next();
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    response.headers.set('X-Content-Type-Options', 'nosniff');
    if (context.url.protocol === 'https:') response.headers.set('Strict-Transport-Security', 'max-age=15552000');
    // The preview is shown inside the editor, in a frame of the admin panel itself.
    response.headers.set('X-Frame-Options', path.startsWith('/admin/preview/') ? 'SAMEORIGIN' : 'DENY');
    return response;
  }

  // ——— Public site: make sure the current content is in memory, then render ———
  await ensureContent();
  // Old addresses (previous site, renamed pages) go to the new ones for good.
  const moved = findRedirect(path);
  if (moved) return context.redirect(moved.includes('#') || !context.url.search ? moved : moved + context.url.search, 301);
  if (slashless) return context.redirect(`${path}/${context.url.search}`, 301);
  const response = await next();
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Once opened over HTTPS, browsers keep to it for half a year.
  if (context.url.protocol === 'https:') response.headers.set('Strict-Transport-Security', 'max-age=15552000');
  // Demo / staging: keep the whole site out of search engines (SITE_INDEXING=true switches it on).
  if (!INDEXING) response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return compressed(context.request, response);
});
