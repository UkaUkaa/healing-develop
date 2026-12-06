/** Reads the "Про центр" editor form (src/components/admin/AboutFields.astro) into page content. */
import type { AboutContent } from '@/data/about';
import { HOME_ICONS } from '@/data/home';
import { href, list } from './home';
import { readImageField } from './uploads';

export async function readAbout(form: FormData, prev: AboutContent): Promise<{ ok: true; about: AboutContent } | { ok: false; error: string; about: AboutContent }> {
  // An emptied required text keeps its previous value instead of leaving a hole in the layout.
  const s = (name: string, max: number, fallback: string) => String(form.get(name) ?? '').trim().slice(0, max) || fallback;
  const opt = (name: string, max: number) => String(form.get(name) ?? '').trim().slice(0, max);
  const on = (name: string) => form.get(name) === 'on';
  const link = (v: string) => (v ? href(v) : '');

  const hero = await readImageField(form, 'a_hero_image', prev.hero.image);
  if (!hero.ok) return { ok: false, error: hero.error, about: prev };
  const kids = await readImageField(form, 'a_kids_image', prev.kids.image);
  if (!kids.ok) return { ok: false, error: kids.error, about: prev };

  const icons: string[] = HOME_ICONS.map((i) => i.value);
  const about: AboutContent = {
    hero: { title: s('a_hero_title', 200, prev.hero.title), lead: opt('a_hero_lead', 600), note: opt('a_hero_note', 300), image: hero.file },
    history: {
      show: on('a_history_show'),
      title: s('a_history_title', 200, prev.history.title),
      text: String(form.get('a_history_text') ?? '').replace(/\r\n/g, '\n').trim().slice(0, 3000),
      faces: [...new Set(list(form, 'a_history_faces', { slug: 160 }, 8).map((r) => r.slug).filter(Boolean))],
    },
    directions: {
      show: on('a_directions_show'),
      title: s('a_directions_title', 200, prev.directions.title),
      columns: prev.directions.columns.map((c, i) => ({
        title: s(`a_col${i}_title`, 60, c.title),
        items: list(form, `a_col${i}_items`, { label: 140, href: 200 }, 8).filter((x) => x.label).map((x) => ({ label: x.label, href: link(x.href) })),
      })),
    },
    infra: {
      show: on('a_infra_show'),
      title: s('a_infra_title', 200, prev.infra.title),
      items: list(form, 'a_infra_items', { icon: 20, t: 80, d: 300, href: 200 }, 6).filter((x) => x.t)
        .map((x) => ({ icon: icons.includes(x.icon) ? x.icon : 'check', t: x.t, d: x.d, href: link(x.href) })),
    },
    approach: {
      show: on('a_approach_show'),
      title: s('a_approach_title', 200, prev.approach.title),
      items: list(form, 'a_approach_items', { t: 120, d: 300 }, 6).filter((x) => x.t).map((x) => ({ t: x.t, d: x.d })),
    },
    partner: { show: on('a_partner_show'), name: s('a_partner_name', 120, prev.partner.name), text: opt('a_partner_text', 800) },
    kids: {
      show: on('a_kids_show'),
      title: s('a_kids_title', 200, prev.kids.title),
      lead: opt('a_kids_lead', 500),
      image: kids.file,
      href: href(s('a_kids_href', 200, prev.kids.href)),
    },
    contacts: { title: s('a_contacts_title', 120, prev.contacts.title) },
  };
  return { ok: true, about };
}
