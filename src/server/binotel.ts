/**
 * Call statistics from the Binotel virtual PBX for the admin panel ("Дзвінки").
 *
 * Calls are read from Binotel on request and kept in memory for a couple of minutes — nothing about
 * a call (number, time, employee) is ever written to the site's database. Only the key pair is stored.
 *
 * Test keys (key "test", secret "test") never reach Binotel: they produce made-up calls, so the section
 * can be shown and checked before the clinic has real keys. Real keys replace them with no other change.
 *
 * The wire format follows the public client libraries for Binotel API 4.0 (Binotel's own description is
 * not published openly), so the reader below accepts every shape those libraries allow.
 */
import { eq } from 'drizzle-orm';
import { getDb, settings } from './db';
import { dateToKyivInput, kyivInputToDate } from './admin';
import { invalidateContent } from './store';
import { diff, logAction } from './audit';

const API = 'https://api.binotel.com/api/4.0';
export const TEST_KEYS = { key: 'test', secret: 'test' } as const;

// ——— Keys: hosting variables win, otherwise what the administrator typed in the admin panel ———

export interface BinotelKeys { key: string; secret: string; source: 'env' | 'admin' | 'none' }

export async function readBinotelKeys(): Promise<BinotelKeys> {
  const key = (process.env.BINOTEL_KEY ?? '').trim(), secret = (process.env.BINOTEL_SECRET ?? '').trim();
  if (key && secret) return { key, secret, source: 'env' };
  const [row] = await getDb().select().from(settings).where(eq(settings.key, 'binotel')).limit(1);
  const saved = row?.value as { key?: string; secret?: string } | undefined;
  if (saved?.key && saved.secret) return { key: saved.key, secret: saved.secret, source: 'admin' };
  return { key: '', secret: '', source: 'none' };
}

export async function saveBinotelKeys(key: string, secret: string, userId: number) {
  const now = new Date(), value = { key, secret };
  const [row] = await getDb().select().from(settings).where(eq(settings.key, 'binotel')).limit(1);
  const was = (row?.value ?? {}) as { key?: string; secret?: string };
  await getDb().insert(settings).values({ key: 'binotel', value, updatedAt: now, updatedBy: userId })
    .onDuplicateKeyUpdate({ set: { value, updatedAt: now, updatedBy: userId } });
  cache.clear();
  // Keys are secrets: the journal gets the masked key and the fact that the secret changed, never the values.
  const shown = (k?: string) => (k ? (k === TEST_KEYS.key ? 'тестовий' : maskKey(k)) : '');
  const changes = [
    ...(was.key !== key && (was.key || key) ? [{ field: 'Ключ', before: shown(was.key), after: shown(key) }] : []),
    ...(was.secret !== secret && (was.secret || secret) ? [{ field: 'Секретний ключ', before: '', after: secret ? 'змінено' : 'прибрано' }] : []),
  ];
  await logAction({ userId, action: key ? 'update' : 'delete', section: 'binotel', target: 'ключі', note: changes.length ? '' : 'Збережено без змін', changes });
}

// ——— Widgets on the public site: the callback button (GetCall) and number substitution (Call Tracking) ———

export interface BinotelWidgets { getcall: string; calltracking: string }

export async function readBinotelWidgets(): Promise<BinotelWidgets> {
  const [row] = await getDb().select().from(settings).where(eq(settings.key, 'binotel-widgets')).limit(1);
  return { getcall: '', calltracking: '', ...(row?.value as Partial<BinotelWidgets> | undefined) };
}

export async function saveBinotelWidgets(value: BinotelWidgets, userId: number) {
  const now = new Date();
  const was = await readBinotelWidgets();
  await getDb().insert(settings).values({ key: 'binotel-widgets', value: { ...value }, updatedAt: now, updatedBy: userId })
    .onDuplicateKeyUpdate({ set: { value: { ...value }, updatedAt: now, updatedBy: userId } });
  invalidateContent();
  const changes = diff(was, value);
  await logAction({ userId, action: 'update', section: 'binotel', target: 'віджети на сайті', note: changes.length ? '' : 'Збережено без змін', changes });
}

/**
 * The widget code as an administrator has it: the bare code from the Binotel cabinet, or the whole
 * <script> snippet pasted as is. Returns the code, '' for an empty field, or null when it is neither.
 */
export function parseWidgetCode(raw: string): string | null {
  const v = raw.trim();
  if (!v) return '';
  const found = /widgetHash\s*=\s*['"]([^'"]+)['"]/.exec(v)?.[1] ?? /widgets\/([a-z0-9]+)\.js/i.exec(v)?.[1] ?? v;
  return /^[a-z0-9]{4,64}$/i.test(found) ? found : null;
}

export const isTest = (k: { key: string; secret: string }) => k.key === TEST_KEYS.key && k.secret === TEST_KEYS.secret;
/** "a1b2••••••" — enough to recognise a key without showing it. */
export const maskKey = (v: string) => (v.length > 8 ? `${v.slice(0, 4)}${'•'.repeat(8)}` : '•'.repeat(v.length));

// ——— One call, the way the admin page needs it ———

export interface Call {
  id: string;
  at: Date;
  incoming: boolean;
  /** Someone talked to the caller (or, for an outgoing call, the person picked up). */
  answered: boolean;
  /** Seconds before the answer or before the caller gave up. */
  wait: number;
  /** Seconds of conversation. */
  talk: number;
  /** The other side's number, digits as Binotel gives them. */
  number: string;
  /** The clinic's line that was called ("Реєстратура"). */
  line: string;
  employee: string;
}

const ANSWERED = new Set(['ANSWER', 'TRANSFER', 'ONLINE', 'VM-SUCCESS', 'SUCCESS']);
/** Not telephone calls at all — text messages go through the same list. */
const NOT_A_CALL = /^SMS/;

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const txt = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '');

function toCall(raw: Raw): Call | null {
  const disposition = txt(raw.disposition).toUpperCase();
  const started = num(raw.startTime);
  if (!started || NOT_A_CALL.test(disposition)) return null;
  const employee = obj(raw.employeeData), line = obj(raw.pbxNumberData);
  return {
    id: txt(raw.generalCallID) || txt(raw.callID) || `${started}-${txt(raw.externalNumber)}`,
    at: new Date(started * 1000),
    incoming: txt(raw.callType) === '0',
    answered: ANSWERED.has(disposition),
    wait: num(raw.waitsec),
    talk: num(raw.billsec),
    number: txt(raw.externalNumber),
    line: txt(line.name) || txt(line.number),
    employee: txt(employee.name) || (txt(raw.internalNumber) ? `Внутрішній ${txt(raw.internalNumber)}` : ''),
  };
}

// ——— Talking to Binotel ———

export class BinotelError extends Error {}

async function request(method: string, params: Raw, keys: BinotelKeys): Promise<Raw> {
  let res: Response, body: Raw | null;
  try {
    res = await fetch(`${API}/${method}.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...params, key: keys.key, secret: keys.secret }),
      signal: AbortSignal.timeout(15_000),
    });
    body = await res.json().catch(() => null) as Raw | null;
  } catch (e) {
    throw new BinotelError(e instanceof Error && e.name === 'TimeoutError' ? 'Binotel не відповів за 15 секунд.' : 'Не вдалося з’єднатися з Binotel.');
  }
  if (body && body.status === 'error') {
    const code = txt(body.code), message = txt(body.message);
    throw new BinotelError(`Binotel відхилив запит${code ? ` (код ${code})` : ''}${message ? `: ${message.replace(/\.$/, '')}.` : '.'}`);
  }
  if (!res.ok || !body) throw new BinotelError(`Binotel відповів помилкою ${res.status}.`);
  return body;
}

const WEEK = 7 * 86_400;

async function fetchCalls(from: Date, to: Date, keys: BinotelKeys): Promise<Call[]> {
  const start = Math.floor(from.getTime() / 1000), stop = Math.floor(to.getTime() / 1000);
  const calls = new Map<string, Call>();
  // A week per request: long periods in one answer are heavy for both sides.
  for (let a = start; a < stop; a += WEEK) {
    const body = await request('stats/list-of-calls-for-period', { startTime: a, stopTime: Math.min(a + WEEK, stop) }, keys);
    const list = body.callDetails;
    for (const raw of Array.isArray(list) ? list : Object.values(obj(list))) {
      const call = toCall(obj(raw));
      if (call) calls.set(call.id, call);
    }
  }
  return [...calls.values()].sort((x, y) => y.at.getTime() - x.at.getTime());
}

// ——— Made-up calls for the test keys: the same for everyone on a given day, so numbers do not jump on reload ———

function random(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const DEMO_STAFF = ['Реєстратура 1', 'Реєстратура 2', 'Реєстратура 3', 'Кол-центр'];
const DEMO_LINES = ['Головний номер', 'Другий номер', 'МРТ і КТ'];
const DEMO_CODES = ['50', '67', '63', '93', '97', '98', '66', '68'];

function demoCalls(from: Date, to: Date): Call[] {
  const calls: Call[] = [], now = Date.now();
  for (let day = kyivDay(from); day.getTime() < to.getTime(); day = nextDay(day)) {
    const key = dateToKyivInput(day, false);
    const rnd = random(Number(key.replaceAll('-', '')));
    const weekday = new Date(`${key}T12:00:00Z`).getUTCDay();
    const total = Math.round((weekday === 0 ? 14 : weekday === 6 ? 38 : 62) * (0.8 + rnd() * 0.4));
    const pool = Array.from({ length: Math.ceil(total * 0.8) }, () => `0${DEMO_CODES[Math.floor(rnd() * DEMO_CODES.length)]}555${String(Math.floor(rnd() * 10_000)).padStart(4, '0')}`);
    for (let i = 0; i < total; i++) {
      // Working day 8:00–20:00 with a morning peak.
      const hour = 8 + Math.min(11.9, Math.abs(rnd() + rnd() - 0.75) * 9);
      const at = new Date(day.getTime() + hour * 3_600_000);
      const incoming = rnd() < 0.72, answered = rnd() < (incoming ? 0.83 : 0.74);
      const call: Call = {
        id: `demo-${key}-${i}`, at, incoming, answered,
        wait: Math.round(answered ? 4 + rnd() * 22 : 8 + rnd() * 40),
        talk: answered ? Math.round(25 + rnd() * rnd() * 420) : 0,
        number: pool[Math.floor(rnd() * pool.length)],
        line: DEMO_LINES[Math.floor(rnd() * rnd() * DEMO_LINES.length)],
        employee: answered || !incoming ? DEMO_STAFF[Math.floor(rnd() * DEMO_STAFF.length)] : '',
      };
      if (at.getTime() >= from.getTime() && at.getTime() < Math.min(to.getTime(), now)) calls.push(call);
    }
  }
  return calls.sort((x, y) => y.at.getTime() - x.at.getTime());
}

// ——— Periods (always Kyiv days) ———

const kyivDay = (at: Date) => kyivInputToDate(dateToKyivInput(at, false))!;
/** Start of the next Kyiv day; noon avoids the hour that moves when the clocks change. */
const nextDay = (dayStart: Date) => kyivDay(new Date(dayStart.getTime() + 36 * 3_600_000));

export const PERIODS = [
  { id: 'today', label: 'Сьогодні', days: 1 },
  { id: 'week', label: '7 днів', days: 7 },
  { id: 'month', label: '30 днів', days: 30 },
] as const;
export type PeriodId = (typeof PERIODS)[number]['id'];

// ——— What the page shows ———

export interface Bucket { label: string; title: string; answered: number; missed: number }
export interface MissedCall { call: Call; /** Someone talked to this number later in the period. */ returned: boolean }
export interface CallStats {
  test: boolean;
  loadedAt: Date;
  incoming: number;
  answered: number;
  missed: number;
  /** Missed calls whose number nobody has talked to since. */
  waiting: number;
  outgoing: number;
  outgoingAnswered: number;
  avgWait: number;
  avgTalk: number;
  buckets: Bucket[];
  staff: { name: string; answered: number; outgoing: number; talk: number }[];
  lines: { name: string; answered: number; missed: number }[];
  missedCalls: MissedCall[];
}

const avg = (list: number[]) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0);
const hourOf = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', hour: '2-digit', hourCycle: 'h23' });
const dayLabel = new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', day: 'numeric', month: 'short' });
const dayTitle = new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', weekday: 'long', day: 'numeric', month: 'long' });

function summarize(calls: Call[], from: Date, to: Date, byHour: boolean, test: boolean): CallStats {
  const incoming = calls.filter((c) => c.incoming), outgoing = calls.filter((c) => !c.incoming);
  const answered = incoming.filter((c) => c.answered), missed = incoming.filter((c) => !c.answered);

  // The last moment somebody actually talked to each number.
  const lastTalk = new Map<string, number>();
  for (const c of calls) if (c.answered && c.number) lastTalk.set(c.number, Math.max(lastTalk.get(c.number) ?? 0, c.at.getTime()));
  const missedCalls = missed.map((call) => ({ call, returned: (lastTalk.get(call.number) ?? 0) > call.at.getTime() }));

  const buckets: Bucket[] = [];
  const index = new Map<string, Bucket>();
  if (byHour) {
    const hours = incoming.map((c) => Number(hourOf.format(c.at)));
    for (let h = Math.min(8, ...hours); h <= Math.max(19, ...hours); h++) {
      const b = { label: String(h), title: `${h}:00–${h + 1}:00`, answered: 0, missed: 0 };
      buckets.push(b); index.set(String(h), b);
    }
  } else {
    for (let day = from; day.getTime() < to.getTime(); day = nextDay(day)) {
      const b = { label: dayLabel.format(day).replace('.', ''), title: dayTitle.format(day), answered: 0, missed: 0 };
      buckets.push(b); index.set(dateToKyivInput(day, false), b);
    }
  }
  for (const c of incoming) {
    const b = index.get(byHour ? String(Number(hourOf.format(c.at))) : dateToKyivInput(c.at, false));
    if (b) b[c.answered ? 'answered' : 'missed']++;
  }

  const staff = new Map<string, CallStats['staff'][number]>();
  for (const c of calls) {
    if (!c.employee || (c.incoming && !c.answered)) continue;
    const row = staff.get(c.employee) ?? { name: c.employee, answered: 0, outgoing: 0, talk: 0 };
    row[c.incoming ? 'answered' : 'outgoing']++; row.talk += c.talk;
    staff.set(c.employee, row);
  }
  const lines = new Map<string, CallStats['lines'][number]>();
  for (const c of incoming) {
    const name = c.line || 'Без назви';
    const row = lines.get(name) ?? { name, answered: 0, missed: 0 };
    row[c.answered ? 'answered' : 'missed']++;
    lines.set(name, row);
  }

  return {
    test, loadedAt: new Date(),
    incoming: incoming.length, answered: answered.length, missed: missed.length,
    waiting: missedCalls.filter((m) => !m.returned).length,
    outgoing: outgoing.length, outgoingAnswered: outgoing.filter((c) => c.answered).length,
    avgWait: avg(answered.map((c) => c.wait)), avgTalk: avg(answered.map((c) => c.talk)),
    buckets,
    staff: [...staff.values()].sort((a, b) => b.answered + b.outgoing - (a.answered + a.outgoing)),
    lines: [...lines.values()].sort((a, b) => b.answered + b.missed - (a.answered + a.missed)),
    missedCalls,
  };
}

const cache = new Map<string, { at: number; stats: CallStats }>();
const FRESH = 2 * 60_000;

/** Statistics for a period. Throws BinotelError with a text an administrator can read. */
export async function callStats(period: PeriodId, keys: BinotelKeys, fresh = false): Promise<CallStats> {
  const days = PERIODS.find((p) => p.id === period)!.days;
  const today = kyivDay(new Date());
  let from = today;
  for (let i = 1; i < days; i++) from = kyivDay(new Date(from.getTime() - 12 * 3_600_000));
  const to = nextDay(today);

  const id = `${keys.key}:${from.getTime()}:${days}`;
  const hit = cache.get(id);
  if (hit && !fresh && Date.now() - hit.at < FRESH) return hit.stats;

  const test = isTest(keys);
  const calls = test ? demoCalls(from, to) : await fetchCalls(from, new Date(), keys);
  const stats = summarize(calls, from, to, days === 1, test);
  cache.set(id, { at: Date.now(), stats });
  return stats;
}

/** 95 → "1 хв 35 с", 40 → "40 с", 3700 → "1 год 2 хв". */
export function formatDuration(seconds: number) {
  if (seconds < 60) return `${seconds} с`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} хв${seconds % 60 ? ` ${seconds % 60} с` : ''}`;
  return `${Math.floor(seconds / 3600)} год ${Math.floor((seconds % 3600) / 60)} хв`;
}
