declare namespace App {
  interface Locals {
    /** Signed-in admin panel user (set by src/middleware.ts for /admin routes). */
    user: import('@/server/auth').SessionUser | null;
    /** Unpublished item shown through /admin/preview/… instead of the published one. */
    preview?: { news?: import('@/lib/content').NewsItem; promo?: import('@/lib/content').Promo; seo?: import('@/lib/content').SeoData; page?: import('@/lib/content').PageContent; doctor?: import('@/lib/content').Doctor; service?: import('@/lib/content').Service };
  }
}
