/**
 * One-time import of the demo content (src/content/*.json + src/data/*.ts) into the database.
 * Entries that already exist are left alone, so it is safe to run again.
 */
import { readdir, readFile } from 'node:fs/promises';
import { and, eq } from 'drizzle-orm';
import { closeDb, entries, getDb, revisions, serviceDoctors, type EntryType, type Snapshot } from '../src/server/db';
import { SERVICES } from '../src/data/services';
import { DOCTOR_GROUP } from '../src/data/doctors';

const db = getDb();
const now = new Date();
const NOTE = 'Імпорт із демо-версії сайту';

async function readDir(dir: string) {
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json'));
  return Promise.all(files.map(async (f) => ({
    slug: f.replace(/\.json$/, ''),
    json: JSON.parse(await readFile(`${dir}/${f}`, 'utf8')) as Record<string, unknown>,
  })));
}

/** Returns the id of the entry and whether it was created now. */
async function upsert(type: EntryType, slug: string, title: string, data: Record<string, unknown>) {
  const [found] = await db.select({ id: entries.id }).from(entries).where(and(eq(entries.type, type), eq(entries.slug, slug)));
  if (found) return { id: found.id, created: false };
  const [res] = await db.insert(entries).values({ type, slug, title, status: 'published', data, createdAt: now, updatedAt: now });
  return { id: res.insertId, created: true };
}

const created: { id: number; type: EntryType; slug: string; title: string; data: Record<string, unknown> }[] = [];
const ids = { service: new Map<string, number>(), doctor: new Map<string, number>() };

// Services: catalogue metadata + long-form content
const serviceContent = new Map((await readDir('src/content/services')).map((f) => [f.slug, f.json]));
for (const [order, { slug, title, doctors: _doctors, ...meta }] of SERVICES.entries()) {
  // `order` keeps the catalogue sequence from the demo (menus and lists rely on it).
  const data = { ...meta, order, content: serviceContent.get(slug) ?? {} };
  const r = await upsert('service', slug, title, data);
  ids.service.set(slug, r.id);
  if (r.created) created.push({ id: r.id, type: 'service', slug, title, data });
}

// Doctors
for (const { slug, json } of await readDir('src/content/doctors')) {
  const { name, ...rest } = json as { name: string };
  const data = { ...rest, group: DOCTOR_GROUP[slug] ?? 'other' };
  const r = await upsert('doctor', slug, name, data);
  ids.doctor.set(slug, r.id);
  if (r.created) created.push({ id: r.id, type: 'doctor', slug, title: name, data });
}

// News
for (const { slug, json } of await readDir('src/content/news')) {
  const { title, ...data } = json as { title: string };
  const r = await upsert('news', slug, title, data);
  if (r.created) created.push({ id: r.id, type: 'news', slug, title, data });
}

// Doctor ↔ service links
const links: { serviceId: number; doctorId: number }[] = [];
for (const s of SERVICES) {
  for (const d of s.doctors) {
    const serviceId = ids.service.get(s.slug), doctorId = ids.doctor.get(d);
    if (serviceId && doctorId) links.push({ serviceId, doctorId });
  }
}
if (links.length) await db.insert(serviceDoctors).ignore().values(links);

// First revision for everything created now
for (const e of created) {
  const mine = links.filter((l) => (e.type === 'doctor' ? l.doctorId === e.id : e.type === 'service' ? l.serviceId === e.id : false));
  const snapshot: Snapshot = {
    slug: e.slug, title: e.title, status: 'published', publishAt: null, expiresAt: null, data: e.data,
    links: mine.map((l) => (e.type === 'doctor' ? l.serviceId : l.doctorId)),
  };
  await db.insert(revisions).values({ entryId: e.id, userId: null, createdAt: now, note: NOTE, snapshot });
}

const byType = (t: EntryType) => created.filter((e) => e.type === t).length;
console.log(`Imported: ${byType('service')} services, ${byType('doctor')} doctors, ${byType('news')} news, ${links.length} links.`);
await closeDb();
