import mysql from 'mysql2/promise';
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import * as schema from './schema';
import { ON_NETLIFY } from '../platform';

if (!process.env.DATABASE_URL) {
  try { process.loadEnvFile(); } catch { /* no .env — variables come from the environment */ }
}

type Db = MySql2Database<typeof schema>;
const store = globalThis as typeof globalThis & { __healingDb?: { db: Db; pool: mysql.Pool } };

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set — see .env.example');
  // timezone "Z": every datetime is stored and read as UTC.
  // Hosted databases give the address with "?ssl-mode=REQUIRED" (the MySQL client spelling), which this driver
  // does not read. REQUIRED means an encrypted connection; VERIFY_* also checks the server's certificate.
  const address = new URL(url);
  const mode = (address.searchParams.get('ssl-mode') ?? '').toUpperCase();
  address.searchParams.delete('ssl-mode');
  const ssl = mode && mode !== 'DISABLED' ? { ssl: { rejectUnauthorized: mode.startsWith('VERIFY') } } : {};
  // On Netlify many copies of the function run side by side; each keeps few connections so the database's limit is not exhausted.
  const pool = mysql.createPool({ uri: address.toString(), timezone: 'Z', connectionLimit: ON_NETLIFY ? 2 : 5, charset: 'utf8mb4', enableKeepAlive: true, ...ssl });
  return { pool, db: drizzle(pool, { schema, mode: 'default' }) };
}

/** One pool per process (kept across dev-server reloads). */
export function getDb(): Db {
  store.__healingDb ??= connect();
  return store.__healingDb.db;
}

export async function closeDb() {
  await store.__healingDb?.pool.end();
  store.__healingDb = undefined;
}

export * from './schema';
