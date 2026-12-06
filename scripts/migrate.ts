/** Applies database migrations from ./drizzle. Safe to run on every deploy. */
import { migrate } from 'drizzle-orm/mysql2/migrator';
import { closeDb, getDb } from '../src/server/db';
import { seedPages } from '../src/server/pages';

await migrate(getDb(), { migrationsFolder: './drizzle' });
await seedPages();
console.log('Database is up to date.');
await closeDb();
