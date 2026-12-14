/**
 * Address correspondence table for the move from the previous site: every old address the site knows
 * (the page each imported entry came from, `data.source`, and every redirect), where it leads now,
 * how (301 or the same address) and whether the page it leads to is actually on the site.
 * Downloaded as a spreadsheet from "Перенаправлення" and handed over before the launch.
 */
import { entries, getDb, redirects } from './db';
import { normalizePath } from './redirects';
import { PUBLIC_BASE } from './store';
import { SYSTEM_PAGES } from './pages';
import { TYPE_LABEL, visibility } from './admin';

export type AddressHow = 'redirect' | 'same' | 'missing';

export interface AddressRow {
  /** Old address as it is opened, with the closing slash pages have ("/ua/nevrologiia/"). */
  from: string;
  /** Where it leads now; empty when nothing does. */
  to: string;
  how: AddressHow;
  /** What is at the new address: "Послуга «Неврологія»", "Розділ «Лікарі (список)»". */
  page: string;
  /** Visibility of that page: "На сайті", "Приховано", … or "Сторінки не знайдено". */
  state: string;
  /** False when the old address ends nowhere: no redirect, a hidden page or a missing one. */
  ok: boolean;
}

export const HOW_LABEL: Record<AddressHow, string> = { redirect: '301', same: 'Адреса та сама', missing: 'Не налаштовано' };

/** Stored without the closing slash; pages (not files like old.html) are opened with it. */
const withSlash = (path: string) => (path === '' ? '/' : path.split('/').at(-1)!.includes('.') ? path : `${path}/`);

export async function addressTable(): Promise<AddressRow[]> {
  const db = getDb();
  const [all, moved] = await Promise.all([db.select().from(entries), db.select().from(redirects)]);

  // Every page of the site by its address, to tell what an old address ends on.
  const targets = new Map<string, { page: string; state: string; live: boolean }>();
  for (const p of SYSTEM_PAGES) targets.set(normalizePath(p.path), { page: `Розділ «${p.name}»`, state: 'На сайті', live: true });
  targets.set(normalizePath('/appointment/'), { page: 'Розділ «Запис на прийом»', state: 'На сайті', live: true });
  const pathOf = (e: (typeof all)[number]) => {
    const system = (e.data as { system?: string }).system;
    return system ?? `${PUBLIC_BASE[e.type]}${e.slug}/`;
  };
  for (const e of all) {
    if ((e.data as { system?: string }).system) continue;
    const v = visibility(e);
    const keptEnded = v.key === 'ended' && e.type === 'promo' && (e.data as { afterEnd?: string }).afterEnd === 'show';
    targets.set(normalizePath(pathOf(e)), { page: `${TYPE_LABEL[e.type]} «${e.title}»`, state: v.label, live: v.key === 'published' || keptEnded });
  }

  const redirectTo = new Map(moved.map((r) => [r.fromPath, r.toPath]));
  const rows = new Map<string, AddressRow>();
  const describe = (from: string, to: string, how: AddressHow): AddressRow => {
    if (how === 'missing') return { from: withSlash(from), to: '', how, page: '', state: 'Стара адреса відкриє «Сторінку не знайдено»', ok: false };
    const target = targets.get(normalizePath(to.split('#')[0]));
    return {
      from: withSlash(from), to, how,
      page: target?.page ?? '',
      state: target?.state ?? 'Сторінки не знайдено',
      ok: !!target?.live,
    };
  };

  // Old addresses of imported entries: kept as they were, redirected, or forgotten.
  for (const e of all) {
    const source = (e.data as { source?: string }).source;
    if (!source) continue;
    const from = normalizePath(source);
    const now = pathOf(e);
    if (from === normalizePath(now)) rows.set(from, describe(from, now, 'same'));
    else if (redirectTo.has(from)) rows.set(from, describe(from, redirectTo.get(from)!, 'redirect'));
    else rows.set(from, describe(from, '', 'missing'));
  }
  // Every other redirect: old addresses typed in by hand or left by a renamed page.
  for (const [from, to] of redirectTo) if (!rows.has(from)) rows.set(from, describe(from, to, 'redirect'));

  return [...rows.values()].sort((a, b) => Number(a.ok) - Number(b.ok) || a.from.localeCompare(b.from));
}

/** The table as CSV for Excel and Google Sheets: semicolons (what Excel expects in Ukraine) and a BOM for the Cyrillic. */
export function addressCsv(rows: AddressRow[], site: URL | undefined) {
  const cell = (v: string) => (/[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const full = (path: string) => (path && site ? new URL(path, site).href : path);
  const lines = [
    ['Стара адреса', 'Нова адреса', 'Повна нова адреса', 'Як', 'Що за новою адресою', 'Стан', 'Перевірка'],
    ...rows.map((r) => [r.from, r.to, full(r.to), HOW_LABEL[r.how], r.page, r.state, r.ok ? 'OK' : 'Потрібна увага']),
  ];
  return `﻿${lines.map((l) => l.map(cell).join(';')).join('\r\n')}\r\n`;
}
