/** Reads the "Головна" editor form (src/components/admin/HomeFields.astro) into home page content. */
import { HOME_ICONS, type HomeContent } from '@/data/home';
import { readImageField } from './uploads';

type Row = Record<string, string>;

export function list(form: FormData, name: string, keys: Record<string, number>, max: number): Row[] {
  let raw: unknown;
  try { raw = JSON.parse(String(form.get(name) ?? '[]')); } catch { return []; }
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r): r is Row => Boolean(r) && typeof r === 'object')
    .map((r) => Object.fromEntries(Object.entries(keys).map(([k, len]) => [k, String(r[k] ?? '').trim().slice(0, len)])))
    .filter((r) => Object.values(r).some(Boolean))
    .slice(0, max);
}

/** Links typed or chosen by an editor stay inside the site. */
export const href = (v: string) => (/^\/(?!\/)[^\s"'<>]*$/.test(v) ? v : '/');

export async function readHome(form: FormData, prev: HomeContent): Promise<{ ok: true; home: HomeContent } | { ok: false; error: string; home: HomeContent }> {
  // An emptied required text keeps its previous value instead of leaving a hole in the layout.
  const s = (name: string, max: number, fallback: string) => String(form.get(name) ?? '').trim().slice(0, max) || fallback;
  const opt = (name: string, max: number) => String(form.get(name) ?? '').trim().slice(0, max);
  const on = (name: string) => form.get(name) === 'on';

  const images: Record<string, string | null> = {};
  for (const [name, current] of [
    ['h_unit0_image', prev.diagnostics.units[0]?.image], ['h_unit1_image', prev.diagnostics.units[1]?.image],
    ['h_about_image', prev.about.image], ['h_kids_image', prev.kids.image],
  ] as const) {
    // Photos shipped with the site are kept by name ("site/…"); the upload helper only replaces or removes.
    const res = await readImageField(form, name, current);
    if (!res.ok) return { ok: false, error: res.error, home: prev };
    images[name] = res.file;
  }

  const icons: string[] = HOME_ICONS.map((i) => i.value);
  const home: HomeContent = {
    hero: {
      kicker: s('h_hero_kicker', 120, prev.hero.kicker),
      title: s('h_hero_title', 200, prev.hero.title),
      lead: s('h_hero_lead', 500, prev.hero.lead),
      chips: list(form, 'h_hero_chips', { label: 40, href: 200 }, 6).filter((c) => c.label && c.href).map((c) => ({ label: c.label, href: href(c.href) })),
      cta: s('h_hero_cta', 60, prev.hero.cta),
      phoneNote: opt('h_hero_phone', 60),
      doctors: list(form, 'h_hero_doctors', { slug: 160 }, 3).map((r) => r.slug).filter(Boolean),
    },
    facts: {
      show: on('h_facts_show'),
      items: list(form, 'h_facts', { k: 30, t: 160, href: 200 }, 4).filter((f) => f.k).map((f) => ({ k: f.k, t: f.t, href: href(f.href) })),
    },
    directions: { show: on('h_directions_show'), title: s('h_directions_title', 200, prev.directions.title), lead: opt('h_directions_lead', 500) },
    diagnostics: {
      show: on('h_diagnostics_show'),
      title: s('h_diagnostics_title', 200, prev.diagnostics.title),
      lead: opt('h_diagnostics_lead', 500),
      units: [0, 1].map((i) => {
        const p = prev.diagnostics.units[i];
        return {
          href: href(s(`h_unit${i}_href`, 200, p.href)),
          tag: opt(`h_unit${i}_tag`, 60),
          title: s(`h_unit${i}_title`, 80, p.title),
          image: images[`h_unit${i}_image`],
          alt: p.alt,
          specs: list(form, `h_unit${i}_specs`, { k: 40, v: 120 }, 4).filter((x) => x.k && x.v).map((x) => ({ k: x.k, v: x.v })),
          where: opt(`h_unit${i}_where`, 120),
        };
      }),
      more: list(form, 'h_diag_more', { t: 60, d: 140, href: 200 }, 8).filter((m) => m.t).map((m) => ({ t: m.t, d: m.d, href: href(m.href) })),
    },
    guide: { show: on('h_guide_show') },
    doctors: {
      show: on('h_doctors_show'),
      title: s('h_doctors_title', 200, prev.doctors.title),
      lead: opt('h_doctors_lead', 500),
      list: [...new Set(list(form, 'h_doctors_list', { slug: 160 }, 12).map((r) => r.slug).filter(Boolean))],
    },
    about: {
      show: on('h_about_show'),
      title: s('h_about_title', 200, prev.about.title),
      lead: opt('h_about_lead', 600),
      image: images.h_about_image,
      caption: opt('h_about_caption', 120),
      points: list(form, 'h_about_points', { icon: 20, t: 80, d: 300 }, 6).filter((p) => p.t)
        .map((p) => ({ icon: icons.includes(p.icon) ? p.icon : 'check', t: p.t, d: p.d })),
    },
    kids: { show: on('h_kids_show'), title: s('h_kids_title', 200, prev.kids.title), lead: opt('h_kids_lead', 500), image: images.h_kids_image },
    how: {
      show: on('h_how_show'),
      title: s('h_how_title', 200, prev.how.title),
      cta: s('h_how_cta', 60, prev.how.cta),
      steps: list(form, 'h_how_steps', { t: 100, d: 400 }, 5).filter((x) => x.t).map((x) => ({ t: x.t, d: x.d })),
    },
    reviews: { show: on('h_reviews_show'), title: s('h_reviews_title', 200, prev.reviews.title), lead: opt('h_reviews_lead', 500) },
    news: { show: on('h_news_show'), title: s('h_news_title', 200, prev.news.title) },
    booking: { title: s('h_booking_title', 120, prev.booking.title), lead: opt('h_booking_lead', 400) },
  };
  if (home.hero.doctors.length < 3) return { ok: false, error: 'На першому екрані має бути три лікарі — оберіть усіх трьох.', home };
  if (new Set(home.hero.doctors).size < 3) return { ok: false, error: 'На першому екрані один лікар обраний двічі — оберіть трьох різних.', home };
  return { ok: true, home };
}
