/** "Завантажити таблицю адрес": old address → new address, for the handover before the launch. */
import type { APIRoute } from 'astro';
import { addressCsv, addressTable } from '@/server/address-table';

export const prerender = false;

export const GET: APIRoute = async ({ site, locals }) => {
  if (locals.user?.role !== 'admin') return new Response('Forbidden', { status: 403 });
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date());
  return new Response(addressCsv(await addressTable(), site), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="healing-adresy-${day}.csv"`,
    },
  });
};
