/** Pages a button in the text can lead to — for the "Кнопка" dialog of the text editor. */
import type { APIRoute } from 'astro';
import { listEntries } from '@/server/entries';
import { SYSTEM_PAGES } from '@/server/pages';

export const prerender = false;

export const GET: APIRoute = async () => {
  const [services, doctors, pages] = await Promise.all([listEntries('service'), listEntries('doctor'), listEntries('page')]);
  const live = <T extends { status: string }>(rows: T[]) => rows.filter((r) => r.status === 'published');
  const groups = [
    { label: 'Сторінки', items: [
      ...SYSTEM_PAGES.map((p) => ({ href: p.path, title: p.name })),
      ...live(pages).filter((p) => !(p.data as { system?: string }).system).map((p) => ({ href: `/${p.slug}/`, title: p.title })),
    ] },
    { label: 'Послуги', items: live(services).map((s) => ({ href: `/services/${s.slug}/`, title: s.title })) },
    { label: 'Лікарі', items: live(doctors).map((d) => ({ href: `/doctors/${d.slug}/`, title: d.title })) },
  ];
  return new Response(JSON.stringify(groups), { headers: { 'Content-Type': 'application/json' } });
};
