import type { APIRoute } from 'astro';
import { getPages, pageUrl, hiddenFromSearch, doctorUrl, getDoctors, getNews, getPromos, getEndedPromos, newsUrl, promoUrl } from '@/lib/content';
import { SERVICES, serviceUrl } from '@/data/services';

/** Built from what is published right now: a hidden page leaves the sitemap immediately. */
export const GET: APIRoute = ({ site }) => {
  const hidden = hiddenFromSearch();
  const paths = [
    '/', '/services/', '/doctors/', '/news/', '/about/', '/contacts/',
    ...getPages().map((p) => pageUrl(p.slug)),
    ...SERVICES.map((s) => serviceUrl(s.slug)),
    ...getDoctors().map((d) => doctorUrl(d.slug)),
    ...getNews().map((n) => newsUrl(n.slug)),
    ...(getPromos().length || getEndedPromos().length ? ['/promo/'] : []),
    ...[...getPromos(), ...getEndedPromos()].map((p) => promoUrl(p.slug)),
  ].filter((p) => !hidden.has(p));
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
    .map((p) => `  <url><loc>${new URL(p, site).href}</loc></url>`)
    .join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
