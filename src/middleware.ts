import { defineMiddleware } from 'astro:middleware';
import { getSessionUser } from '@/server/auth';
import { ensureContent, findRedirect } from '@/server/store';
import { cachedImage } from '@/server/image-cache';
import { renderUpload } from '@/server/uploads';
import { INDEXING } from '@/data/site';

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

  // ——— Admin panel: signed-in users only ———
  if (path.startsWith('/admin')) {
    const user = await getSessionUser(context.cookies);
    context.locals.user = user;

    const onLogin = path === LOGIN || path === '/admin/login';
    if (!user && !onLogin) return context.redirect(LOGIN);
    if (user && onLogin) return context.redirect('/admin/');

    const response = await next();
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    response.headers.set('X-Frame-Options', 'DENY');
    return response;
  }

  // ——— Public site: make sure the current content is in memory, then render ———
  await ensureContent();
  // Old addresses (previous site, renamed pages) go to the new ones for good.
  const moved = findRedirect(path);
  if (moved) return context.redirect(moved.includes('#') || !context.url.search ? moved : moved + context.url.search, 301);
  const response = await next();
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Demo / staging: keep the whole site out of search engines (SITE_INDEXING=true switches it on).
  if (!INDEXING) response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
});
