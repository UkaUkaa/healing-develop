/**
 * Clinic contacts and counter ids editable in the admin panel.
 *
 * The site reads them from src/data/site.ts (PHONES, LOCATIONS, SITE), as it always did.
 * What an administrator saved is laid over those objects in place, so every header, footer,
 * card and schema.org block picks up the change without knowing where it came from.
 */
import { eq } from 'drizzle-orm';
import { getDb, settings } from './db';
import { invalidateContent } from './store';
import { diff, logAction } from './audit';
import { settingsView } from './audit-view';
import { LOCATIONS, PHONES, SITE, type Location, type Phone } from '@/data/site';
import { ANALYTICS } from '@/data/analytics';

export interface ExtraPhone { number: string; note: string }
export interface LocationSettings { street: string; hours: string; mapQuery: string; extra: ExtraPhone[] }
export interface SiteSettings {
  phones: { main: string; second: string; viber: string; ct: string };
  locations: Record<Location['id'], LocationSettings>;
  emails: { main: string; privacy: string };
  social: { instagram: string; facebook: string };
  analytics: { gtm: string; ga4: string; ads: string; adsBooking: string; adsPhone: string };
}

/** Any way of typing a Ukrainian number → its 9 significant digits, or null. */
function digits9(raw: string): string | null {
  let d = raw.replace(/\D/g, '');
  d = d.startsWith('380') ? d.slice(3) : d.startsWith('38') ? d.slice(2) : d.replace(/^0/, '');
  return d.length === 9 ? d : null;
}
/** "+38 (097) 081-77-77", or null when it is not a full number. */
export function formatPhone(raw: string): string | null {
  const d = digits9(raw);
  return d ? `+38 (0${d.slice(0, 2)}) ${d.slice(2, 5)}-${d.slice(5, 7)}-${d.slice(7)}` : null;
}
const telHref = (display: string) => `tel:+380${digits9(display) ?? ''}`;

// ——— What the code ships with (read once, before anything is laid over it) ———
const sharedPhones = new Map(LOCATIONS.map((l) => [l.id, l.phones.filter((p) => Object.values(PHONES).includes(p as never))]));
const viberDefault = decodeURIComponent(PHONES.viber.href.split('number=')[1] ?? '');

export const DEFAULT_SITE: SiteSettings = {
  phones: { main: PHONES.main.display, second: PHONES.second.display, viber: formatPhone(viberDefault) ?? '', ct: SITE.ct.phone.display },
  locations: Object.fromEntries(LOCATIONS.map((l) => [l.id, {
    street: l.street,
    hours: l.hours ?? '',
    mapQuery: l.mapQuery,
    extra: l.phones.filter((p) => !sharedPhones.get(l.id)!.includes(p)).map((p) => ({ number: formatPhone(p.display) ?? p.display, note: p.note ?? '' })),
  }])) as SiteSettings['locations'],
  emails: { ...SITE.emails },
  social: { instagram: SITE.social[0].href, facebook: SITE.social[1].href },
  analytics: { gtm: '', ga4: '', ads: '', adsBooking: '', adsPhone: '' },
};

/**
 * The map search the code used to ship with. "Save" in the admin panel stores every field, so this text may sit in
 * the database without anyone having chosen it; it leads to a neighbour's building, so the new default replaces it.
 */
const OLD_MAP_QUERY = 'Житомир, Чуднівське шосе, 1';

/** Saved values over the defaults, section by section, so a setting added later still has a value. */
export function mergeSite(saved: Partial<SiteSettings> | undefined): SiteSettings {
  const d = DEFAULT_SITE;
  return {
    phones: { ...d.phones, ...saved?.phones },
    locations: Object.fromEntries(Object.entries(d.locations).map(([id, loc]) => {
      const merged = { ...loc, ...saved?.locations?.[id as Location['id']] };
      if (merged.mapQuery === OLD_MAP_QUERY) merged.mapQuery = loc.mapQuery;
      return [id, merged];
    })) as SiteSettings['locations'],
    emails: { ...d.emails, ...saved?.emails },
    social: { ...d.social, ...saved?.social },
    analytics: { ...d.analytics, ...saved?.analytics },
  };
}

const setPhone = (target: Phone, display: string) => { target.display = display; target.href = telHref(display); };
type Writable<T> = { -readonly [K in keyof T]: Writable<T[K]> };

/** Lays the settings over the objects the site reads. Called by the store on every content load. */
export function applySite(s: SiteSettings) {
  setPhone(PHONES.main, s.phones.main);
  setPhone(PHONES.second, s.phones.second);
  setPhone(PHONES.transport, s.phones.main);
  PHONES.viber.href = `viber://chat?number=%2B380${digits9(s.phones.viber) ?? ''}`;
  const site = SITE as Writable<typeof SITE>;
  setPhone(site.ct.phone as Phone, s.phones.ct);
  site.emails.main = s.emails.main as never;
  site.emails.privacy = s.emails.privacy as never;
  (site.social[0] as { href: string }).href = s.social.instagram;
  (site.social[1] as { href: string }).href = s.social.facebook;
  for (const l of LOCATIONS) {
    const loc = s.locations[l.id];
    l.street = l.name = loc.street;
    l.hours = loc.hours || undefined;
    l.mapQuery = loc.mapQuery || `${l.city}, ${loc.street}`;
    l.phones = [
      ...sharedPhones.get(l.id)!,
      ...loc.extra.map((p) => ({ display: p.number, href: telHref(p.number), ...(p.note ? { note: p.note } : {}) })),
    ];
  }
  Object.assign(ANALYTICS, s.analytics);
}

export async function readSiteSettings(): Promise<SiteSettings> {
  const [row] = await getDb().select().from(settings).where(eq(settings.key, 'site')).limit(1);
  return mergeSite(row?.value as Partial<SiteSettings> | undefined);
}

export async function saveSiteSettings(value: SiteSettings, userId: number) {
  const now = new Date();
  const was = await readSiteSettings();
  const json = value as unknown as Record<string, unknown>;
  await getDb().insert(settings).values({ key: 'site', value: json, updatedAt: now, updatedBy: userId })
    .onDuplicateKeyUpdate({ set: { value: json, updatedAt: now, updatedBy: userId } });
  invalidateContent();
  const changes = diff(settingsView(was), settingsView(value));
  await logAction({ userId, action: 'update', section: 'settings', note: changes.length ? '' : 'Збережено без змін', changes });
}
