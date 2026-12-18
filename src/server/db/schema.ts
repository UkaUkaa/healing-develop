/**
 * Database schema (MySQL). Every editable thing on the site is an "entry":
 * a doctor, a service, a news item, a promo or a free page. Type-specific fields live in `data`,
 * which keeps one editor, one history and one restore mechanism for all of them.
 */
import { boolean, customType, datetime, index, int, mysqlEnum, mysqlTable, primaryKey, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';

/**
 * JSON column that works the same on MySQL and MariaDB: MariaDB stores JSON as text
 * and the driver may hand it back as a string.
 */
const json = <T>(name: string) =>
  customType<{ data: T; driverData: string }>({
    dataType: () => 'json',
    toDriver: (value) => JSON.stringify(value),
    fromDriver: (value) => (typeof value === 'string' ? JSON.parse(value) : value) as T,
  })(name);

export const ROLES = ['admin', 'editor'] as const;
export type Role = (typeof ROLES)[number];

export const ENTRY_TYPES = ['doctor', 'service', 'news', 'promo', 'page'] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];

export const STATUSES = ['draft', 'published', 'hidden'] as const;
export type Status = (typeof STATUSES)[number];

export const users = mysqlTable('users', {
  id: int('id').autoincrement().primaryKey(),
  login: varchar('login', { length: 64 }).notNull().unique(),
  name: varchar('name', { length: 120 }).notNull(),
  role: mysqlEnum('role', ROLES).notNull().default('editor'),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  blocked: boolean('blocked').notNull().default(false),
  createdAt: datetime('created_at').notNull(),
  lastLoginAt: datetime('last_login_at'),
});

export const sessions = mysqlTable('sessions', {
  /** SHA-256 of the cookie token — the token itself is never stored. */
  id: varchar('id', { length: 64 }).primaryKey(),
  userId: int('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: datetime('created_at').notNull(),
  expiresAt: datetime('expires_at').notNull(),
}, (t) => [index('sessions_user').on(t.userId)]);

export const entries = mysqlTable('entries', {
  id: int('id').autoincrement().primaryKey(),
  type: mysqlEnum('type', ENTRY_TYPES).notNull(),
  slug: varchar('slug', { length: 160 }).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  status: mysqlEnum('status', STATUSES).notNull().default('draft'),
  /** Scheduled publication (UTC). Null = visible as soon as status is "published". */
  publishAt: datetime('publish_at'),
  /** End of a promo (UTC). */
  expiresAt: datetime('expires_at'),
  data: json<Record<string, unknown>>('data').notNull(),
  createdAt: datetime('created_at').notNull(),
  updatedAt: datetime('updated_at').notNull(),
  updatedBy: int('updated_by').references(() => users.id, { onDelete: 'set null' }),
}, (t) => [uniqueIndex('entries_type_slug').on(t.type, t.slug)]);

/**
 * Wrong passwords per login + address, for the pause after several misses. Kept in the database
 * because on serverless hosting every request may land in a fresh process with an empty memory.
 */
export const loginFails = mysqlTable('login_fails', {
  /** SHA-256 of "login|address". */
  key: varchar('key', { length: 64 }).primaryKey(),
  count: int('count').notNull(),
  /** Sign-in is refused until this moment (UTC). Null = not paused. */
  until: datetime('until'),
  lastAt: datetime('last_at').notNull(),
});

/** Which doctors work in which services (shown on both pages). */
export const serviceDoctors = mysqlTable('service_doctors', {
  serviceId: int('service_id').notNull().references(() => entries.id, { onDelete: 'cascade' }),
  doctorId: int('doctor_id').notNull().references(() => entries.id, { onDelete: 'cascade' }),
}, (t) => [primaryKey({ columns: [t.serviceId, t.doctorId] })]);

export interface Snapshot {
  slug: string;
  title: string;
  status: Status;
  publishAt: string | null;
  expiresAt: string | null;
  data: Record<string, unknown>;
  /** Linked entry ids (services for a doctor, doctors for a service). */
  links: number[];
}

/** Full copy of an entry after every save: who changed what and when, and the source for "restore". */
export const revisions = mysqlTable('revisions', {
  id: int('id').autoincrement().primaryKey(),
  entryId: int('entry_id').notNull().references(() => entries.id, { onDelete: 'cascade' }),
  userId: int('user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: datetime('created_at').notNull(),
  note: varchar('note', { length: 255 }).notNull().default(''),
  snapshot: json<Snapshot>('snapshot').notNull(),
}, (t) => [index('revisions_entry').on(t.entryId, t.createdAt)]);

/** Permanent (301) redirects: old addresses of the previous site and addresses changed in the admin panel. */
export const redirects = mysqlTable('redirects', {
  id: int('id').autoincrement().primaryKey(),
  /** Path without the trailing slash, lower-case: "/poslugi/mrt". */
  fromPath: varchar('from_path', { length: 255 }).notNull().unique(),
  /** Path on this site, as it should be opened: "/services/mrt-3t/". */
  toPath: varchar('to_path', { length: 255 }).notNull(),
  createdAt: datetime('created_at').notNull(),
  createdBy: int('created_by').references(() => users.id, { onDelete: 'set null' }),
});

/** Site-wide settings edited in the admin panel (one row per group, e.g. "booking"). */
export const settings = mysqlTable('settings', {
  key: varchar('key', { length: 64 }).primaryKey(),
  value: json<Record<string, unknown>>('value').notNull(),
  updatedAt: datetime('updated_at').notNull(),
  updatedBy: int('updated_by').references(() => users.id, { onDelete: 'set null' }),
});

/**
 * Delivery journal of the booking form: when a request came and whether it was passed on.
 * Deliberately holds NO personal data — no name, phone or comment is ever written here.
 */
export const formEvents = mysqlTable('form_events', {
  id: int('id').autoincrement().primaryKey(),
  createdAt: datetime('created_at').notNull(),
  ok: boolean('ok').notNull(),
  /** Technical reason of a failure ("SMTP: connection refused"); empty on success. */
  detail: varchar('detail', { length: 255 }).notNull().default(''),
}, (t) => [index('form_events_created').on(t.createdAt)]);

/** One line of "було → стало" in the action journal. Values are already texts a person can read. */
export interface AuditChange { field: string; before: string; after: string }

/**
 * Action journal of the admin panel ("Журнал"): who did what and when, with the changed fields.
 * `userName` is a copy, so a line stays readable whatever happens to the account later.
 * Passwords and secret keys are never written here — only the fact that they changed.
 */
export const auditLog = mysqlTable('audit_log', {
  id: int('id').autoincrement().primaryKey(),
  createdAt: datetime('created_at').notNull(),
  userId: int('user_id').references(() => users.id, { onDelete: 'set null' }),
  userName: varchar('user_name', { length: 120 }).notNull().default(''),
  /** create, update, delete, restore, import, upload, login, login-failed, logout. */
  action: varchar('action', { length: 24 }).notNull(),
  /** What was touched: an entry type, "settings", "booking", "binotel", "redirect", "user" or "auth". */
  section: varchar('section', { length: 24 }).notNull(),
  /** Name of the thing as it was at that moment ("МРТ 3 Тесла"). */
  target: varchar('target', { length: 255 }).notNull().default(''),
  targetId: int('target_id'),
  note: varchar('note', { length: 255 }).notNull().default(''),
  changes: json<AuditChange[]>('changes').notNull(),
  /** Filled for sign-ins only. */
  ip: varchar('ip', { length: 45 }).notNull().default(''),
}, (t) => [index('audit_log_created').on(t.createdAt), index('audit_log_user').on(t.userId)]);
