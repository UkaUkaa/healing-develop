import type { APIRoute } from 'astro';
import { INDEXING } from '@/data/site';

/** robots.txt follows the SITE_INDEXING switch: demo builds stay out of search engines. */
export const GET: APIRoute = ({ site }) => {
  const body = INDEXING
    ? `User-agent: *\nAllow: /\nDisallow: /appointment/\nDisallow: /admin/\n\nSitemap: ${new URL('/sitemap.xml', site).href}\n`
    : `# Demo build — indexing disabled (set SITE_INDEXING=true for production)\nUser-agent: *\nDisallow: /\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
