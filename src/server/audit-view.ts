/**
 * An entry the way its editor shows it — the form the action journal compares (see diff() in ./audit).
 *
 * Stored data is shaped for the site: the text is "intro + sections", places and groups are ids, built-in
 * pages keep only what differs from their defaults. Compared as stored, a save would report changes nobody
 * made. Here the same data becomes what a person saw on the screen: one text block after another,
 * names instead of ids, defaults filled in.
 */
import type { Block, FaqItem, PriceGroup, Section } from '@/lib/content';
import type { EntryType } from './db';
import { toFlat } from './body';
import { CATEGORIES } from '@/data/services';
import { DOCTOR_GROUPS } from '@/data/doctors';
import { LOCATIONS } from '@/data/site';
import { HOME_ICONS, mergeHome } from '@/data/home';
import { mergeAbout } from '@/data/about';
import { HEADS } from '@/data/heads';

type Data = Record<string, unknown>;
/** Titles of services and names of doctors by page address — for fields that refer to them. */
export interface Names { service: Map<string, string>; doctor: Map<string, string> }

const DAYS = ['Понеділок', 'Вівторок', 'Середа', 'Четвер', 'П’ятниця', 'Субота', 'Неділя'];

const HEADING: Record<number, string> = { 2: 'Заголовок', 3: 'Підзаголовок', 4: 'Малий заголовок' };

/** One block of a text as a line a person can read. */
export function blockText(b: Block): string {
  switch (b.t) {
    case 'p': return b.x;
    case 'h': return `${HEADING[b.l] ?? 'Заголовок'}: ${b.x}`;
    case 'ul': return b.items.map((item, i) => `${b.ordered ? `${i + 1}.` : '•'} ${item}`).join('\n');
    case 'img': return `Фото ${b.src}${b.alt ? ` — ${b.alt}` : ''}${b.caption ? ` (підпис: ${b.caption})` : ''}`;
    case 'btn': return `Кнопка «${b.label}» → ${b.href === 'book' ? 'форма запису' : b.href}`;
    case 'note': return `Примітка: ${b.x}`;
    case 'table': return `Таблиця:\n${b.rows.map((r) => r.join(' | ')).join('\n')}`;
    default: return '';
  }
}

const locationName = (id: unknown) => LOCATIONS.find((l) => l.id === id)?.name ?? String(id);
const named = (map: Map<string, string>) => (slug: unknown) => map.get(String(slug)) ?? String(slug);
const iconName = (v: unknown) => HOME_ICONS.find((i) => i.value === v)?.label ?? String(v ?? '');

/** Text, questions and prices — the part every kind of entry stores the same way. */
function bodyView(host: Data): Data {
  const { intro, sections, faq, prices, ...rest } = host as Data & { intro?: Block[]; sections?: Section[]; faq?: FaqItem[]; prices?: PriceGroup[] };
  const out: Data = { ...rest };
  if (intro || sections) out.body = toFlat({ intro, sections }).map(blockText);
  if (faq?.length) out.faq = faq.map((f) => `${f.q}\n${f.a.map(blockText).join('\n')}`);
  if (prices?.length) {
    // By group and service name, so a changed price reads "Ціни › МРТ › Голова: 1200 → 1400".
    const groups: Data = {};
    for (const g of prices) {
      const rows: Data = {};
      if (g.note) rows['примітка до групи'] = g.note;
      for (const item of g.items) {
        let name = item.name;
        for (let n = 2; name in rows; n++) name = `${item.name} (${n})`;
        rows[name] = item.price || 'без ціни';
      }
      let title = g.title || 'без назви групи';
      for (let n = 2; title in groups; n++) title = `${g.title} (${n})`;
      groups[title] = rows;
    }
    out.prices = groups;
  }
  return out;
}

export function entryView(type: EntryType, data: Data, names: Names): Data {
  let v: Data = { ...data };
  // A service keeps its text one level down.
  if (isData(v.content)) v.content = bodyView(v.content);
  else v = bodyView(v);

  if (typeof v.category === 'string') v.category = CATEGORIES.find((c) => c.id === v.category)?.title ?? v.category;
  if (typeof v.group === 'string') v.group = DOCTOR_GROUPS.find((g) => g.id === v.group)?.title ?? v.group;
  if (Array.isArray(v.locations)) v.locations = v.locations.map(locationName);
  if (type === 'promo') {
    if (typeof v.service === 'string') v.service = named(names.service)(v.service);
    v.afterEnd = v.afterEnd === 'show' ? 'залишити на сайті як завершену' : 'прибрати з сайту';
  }
  if (Array.isArray(v.facts)) v.facts = Object.fromEntries((v.facts as { label: string; value: string }[]).map((f) => [f.label, f.value]));
  if (isData(v.experience)) v.experience = v.experience.label;
  if (isData(v.schedule)) {
    const days = Array.isArray(v.schedule.days) ? v.schedule.days : [];
    v.schedule = { ...Object.fromEntries(DAYS.map((d, i) => [d, days[i] ?? ''])), note: v.schedule.note };
  }

  // Built-in pages store only what an editor changed; what they showed before is the default.
  if (typeof v.system === 'string') {
    const doctor = named(names.doctor);
    if (v.system === '/') {
      const home = structuredClone(mergeHome(v.home as never)) as unknown as Record<string, Data>;
      home.hero.doctors = (home.hero.doctors as string[]).map(doctor);
      home.doctors.list = (home.doctors.list as string[]).map(doctor);
      home.about.points = (home.about.points as Data[]).map((p) => ({ ...p, icon: iconName(p.icon) }));
      v.home = home;
    }
    if (v.system === '/about/') {
      const about = structuredClone(mergeAbout(v.about as never)) as unknown as Record<string, Data>;
      about.history.faces = (about.history.faces as string[]).map(doctor);
      about.infra.items = (about.infra.items as Data[]).map((p) => ({ ...p, icon: iconName(p.icon) }));
      v.about = about;
    }
    const spec = HEADS[v.system];
    if (spec) v.head = { ...spec.defaults, ...(v.head as object) };
  }
  return v;
}

const isData = (x: unknown): x is Data => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Site settings with the clinic's addresses by name instead of id. */
export function settingsView(value: unknown): unknown {
  if (!isData(value) || !isData(value.locations)) return value;
  return { ...value, locations: Object.fromEntries(Object.entries(value.locations).map(([id, v]) => [locationName(id), v])) };
}
