import type { Section } from './content';

export interface Group { id: string; title: string; kind: Section['kind']; head: Section; children: Section[] }

/** Ukrainian-safe slug for in-page anchors. */
const TR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i',
  к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch',
  ш: 'sh', щ: 'shch', ь: '', ю: 'iu', я: 'ia',
};
export const anchor = (s: string) =>
  s.toLowerCase().split('').map((c) => TR[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

/** Groups flat sections into top-level groups with nested children. */
export function groupSections(sections: Section[]): Group[] {
  if (!sections.length) return [];
  const top = Math.min(...sections.map((s) => s.level));
  const groups: Group[] = [];
  const used = new Set<string>();
  const listOnly = (s: Section) => s.blocks.length > 0 && s.blocks.every((b) => b.t === 'ul' || b.t === 'h');
  for (const s of sections) {
    // Booking/contact leftovers from the source are replaced by our own booking block
    if (/^(запис|запишіться)|запис у |— запис/i.test(s.title) && !s.blocks.some((b) => b.t === 'ul')) continue;
    const prev = groups[groups.length - 1];
    // A run of list-only sections after a "Які / Види …" heading becomes one grouped section (e.g. MRI study types)
    const catalogueParent = prev && (/^(які|який|види)/i.test(prev.title) || prev.children.length > 0 && prev.children.every(listOnly));
    if (prev && s.level === top && listOnly(s) && catalogueParent) {
      prev.children.push(s);
      continue;
    }
    if (s.level > top && groups.length) {
      groups[groups.length - 1].children.push(s);
      continue;
    }
    let id = anchor(s.title) || `section-${groups.length + 1}`;
    while (used.has(id)) id += '-2';
    used.add(id);
    groups.push({ id, title: s.title, kind: s.kind, head: s, children: [] });
  }
  return groups;
}

/** Short TOC label: drop location/brand tails like "у Житомирі", "в медичному центрі «ХІЛІНГ»". */
export function tocLabel(title: string) {
  return title
    .replace(/\s*[—–-]\s.*$/, '')
    .replace(/\s+(у|в)\s+(Житомирі|медичному центрі|клініці|Медичному центрі)[^?]*$/i, '')
    .replace(/[:?]$/, '')
    .trim();
}
