/**
 * Outgoing mail through a mailbox of the site (SMTP). The mailbox is set in the admin panel
 * ("Форма запису" → "Поштова скринька сайту") or, on hosting that prefers it, in the SMTP_* variables —
 * those win, and the admin panel then only shows that the mailbox is set there.
 *
 * The password lives on the server only: in the database row of the setting (or the variable),
 * never in a page, the journal or anything else sent to the browser.
 */
import nodemailer from 'nodemailer';
import { eq } from 'drizzle-orm';
import { getDb, settings, type AuditChange } from './db'; // also makes sure .env is loaded when the variables are not in the environment
import { logAction } from './audit';

export interface MailConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  /** Sender address; the login when empty. */
  from: string;
  source: 'env' | 'admin' | 'none';
}

const SETTING = 'mail';
const EMPTY: MailConfig = { host: '', port: 465, user: '', password: '', from: '', source: 'none' };

function fromEnv(): MailConfig | null {
  const host = (process.env.SMTP_HOST ?? '').trim();
  if (!host) return null;
  const user = (process.env.SMTP_USER ?? '').trim();
  return {
    host, port: Number(process.env.SMTP_PORT) || 465, user, password: process.env.SMTP_PASS ?? '',
    from: (process.env.MAIL_FROM ?? '').trim() || user, source: 'env',
  };
}

// A booking reads the settings once; keep them for a short while instead of asking the database every time.
let cached: { at: number; value: MailConfig } | null = null;

export async function readMailConfig(): Promise<MailConfig> {
  const env = fromEnv();
  if (env) return env;
  if (cached && Date.now() - cached.at < 30_000) return cached.value;
  const [row] = await getDb().select().from(settings).where(eq(settings.key, SETTING)).limit(1);
  const saved = row?.value as Partial<MailConfig> | undefined;
  const value: MailConfig = saved?.host
    ? { host: saved.host, port: Number(saved.port) || 465, user: saved.user ?? '', password: saved.password ?? '', from: saved.from || saved.user || '', source: 'admin' }
    : EMPTY;
  cached = { at: Date.now(), value };
  return value;
}

/** True when the site knows how to send mail. Without it the booking form stays in demo mode. */
export const mailReady = (c: MailConfig) => Boolean(c.host && c.from);

const transportFor = (c: MailConfig) => nodemailer.createTransport({
  host: c.host, port: c.port,
  secure: c.port === 465,
  auth: c.user ? { user: c.user, pass: c.password } : undefined,
  connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
});

export async function sendMail(message: { to: string[]; subject: string; text: string; html?: string }, config?: MailConfig) {
  const c = config ?? await readMailConfig();
  const transport = transportFor(c);
  try {
    await transport.sendMail({ from: { name: 'Сайт ХІЛІНГ', address: c.from }, ...message });
  } finally {
    transport.close();
  }
}

/** Signs in to the mailbox without sending anything. Returns an error text, or null when it works. */
export async function checkMailbox(c: MailConfig): Promise<string | null> {
  const transport = transportFor(c);
  try {
    await transport.verify();
    return null;
  } catch (e) {
    return mailError(e);
  } finally {
    transport.close();
  }
}

export interface MailInput { host: string; port: number; user: string; password: string; from: string }

/** Saves the mailbox typed in the admin panel; an empty password keeps the saved one. Empty host = switched off. */
export async function saveMailConfig(input: MailInput, userId: number) {
  const was = await readMailConfig();
  const password = input.password || (was.source === 'admin' ? was.password : '');
  const value = input.host ? { host: input.host, port: input.port, user: input.user, password, from: input.from } : {};
  const now = new Date();
  await getDb().insert(settings).values({ key: SETTING, value, updatedAt: now, updatedBy: userId })
    .onDuplicateKeyUpdate({ set: { value, updatedAt: now, updatedBy: userId } });
  cached = null;
  // The password never reaches the journal — only the fact that it changed.
  const before = was.source === 'admin' ? was : EMPTY;
  const after = input.host ? { ...value, source: 'admin' } as MailConfig : EMPTY;
  const changes: AuditChange[] = [];
  const add = (field: string, a: string, b: string) => { if (a !== b) changes.push({ field, before: a, after: b }); };
  add('Поштовий сервер', before.host, after.host);
  add('Порт', before.host ? String(before.port) : '', after.host ? String(after.port) : '');
  add('Логін', before.user, after.user);
  add('Адреса відправника', before.from, after.from);
  if (before.password !== after.password) changes.push({ field: 'Пароль', before: '', after: after.password ? 'змінено' : 'прибрано' });
  await logAction({
    userId, action: input.host ? 'update' : 'delete', section: 'booking', target: 'поштова скринька сайту',
    note: changes.length ? '' : 'Збережено без змін', changes,
  });
}

/** Short technical reason for the journal — never includes the message itself. */
export function mailError(e: unknown) {
  const err = e as { code?: string; responseCode?: number; message?: string };
  return ['SMTP', err.code, err.responseCode, (err.message ?? '').split('\n')[0]].filter(Boolean).join(' ').slice(0, 250);
}
