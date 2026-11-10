/** Compact search index built at compile time and inlined into pages that show the search box. */
import { categoryById, serviceUrl } from '@/data/services';
import { doctorUrl, getDoctors, getServices, prettySpecialty } from './content';

export interface SearchEntry {
  /** type: s = service, d = doctor */
  k: 's' | 'd';
  t: string; // title
  m: string; // meta line
  u: string; // url
  q: string; // normalised haystack
}

export const normalize = (s: string) =>
  s.toLowerCase().replace(/[’'ʼ`]/g, '').replace(/ё/g, 'е').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

export function buildSearchIndex(): SearchEntry[] {
  const services: SearchEntry[] = getServices().map((s) => ({
    k: 's',
    t: s.title,
    m: categoryById(s.category).title,
    u: serviceUrl(s.slug),
    q: normalize([s.title, s.menuTitle, s.summary, ...s.keywords].filter(Boolean).join(' ')),
  }));
  const doctors: SearchEntry[] = getDoctors().map((d) => ({
    k: 'd',
    t: d.name,
    m: prettySpecialty(d.specialty),
    u: doctorUrl(d.slug),
    q: normalize(`${d.name} ${d.specialty} ${d.groupTitle}`),
  }));
  return [...services, ...doctors];
}
