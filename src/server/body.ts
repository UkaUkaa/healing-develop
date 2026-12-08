/**
 * Article text travels between the editor and the database as one flat list of blocks
 * (paragraph, heading, list). On the site it is stored as "intro + sections with titles",
 * the shape the page templates already render.
 */
import type { Block, Section } from '@/lib/content';

// Same rule as isUpload() in src/lib/content.ts. Kept here because that module needs the site's build
// (import.meta.glob), while this file is also loaded by the plain scripts in scripts/.
const isUpload = (file: string | null | undefined) => Boolean(file && /^[a-z0-9]{16}-\d{1,5}x\d{1,5}\.webp$/.test(file));

type Body = { intro?: Block[]; sections?: Section[] };

/** In the editor: 2 = section heading, 3 = sub-section heading, 4 = small heading inside the text. */
const SMALL = 4;
const inner = (b: Block): Block => (b.t === 'h' ? { ...b, l: SMALL } : b);

export function toFlat({ intro = [], sections = [] }: Body): Block[] {
  // Imported pages number their headings differently; the editor always shows the top ones as "Заголовок".
  const top = Math.min(...sections.map((s) => s.level));
  return [
    ...intro.map(inner),
    ...sections.flatMap((s) => [{ t: 'h' as const, l: s.level === top ? 2 : 3, x: s.title }, ...s.blocks.map(inner)]),
  ];
}

/**
 * `previous` is what the page had before the edit. A section keeps its special look
 * ("when to come", "preparation", steps…) as long as its heading or its text is unchanged.
 */
export function fromFlat(blocks: Block[], previous: Section[] = []): { intro: Block[]; sections: Section[] } {
  const intro: Block[] = [];
  const sections: Section[] = [];
  for (const b of blocks) {
    if (b.t === 'h' && b.l !== SMALL) sections.push({ title: b.x, kind: 'text', level: b.l === 3 ? 3 : 2, blocks: [] });
    else (sections.at(-1)?.blocks ?? intro).push(b);
  }
  const byTitle = new Map<string, Section[]>();
  for (const s of previous) byTitle.set(s.title, [...(byTitle.get(s.title) ?? []), s]);
  sections.forEach((s, i) => {
    const same = byTitle.get(s.title)?.shift();
    const renamed = previous[i] && JSON.stringify(previous[i].blocks.map(inner)) === JSON.stringify(s.blocks) ? previous[i] : undefined;
    s.kind = (same ?? renamed)?.kind ?? 'text';
  });
  return { intro, sections };
}

// Only ordinary spaces and line breaks are collapsed: non-breaking spaces are typography and must survive.
const clean = (v: unknown, max: number) => String(v ?? '').replace(/[ \t\r\n]+/g, ' ').replace(/^ | $/g, '').slice(0, max);

/** Reads what the editor sent. Returns null when it cannot be read, so a save never wipes the text. */
export function readFlat(raw: string): Block[] | null {
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(parsed)) return null;
  const out: Block[] = [];
  for (const b of parsed.slice(0, 800)) {
    if (b?.t === 'p') { const x = clean(b.x, 5000); if (x) out.push({ t: 'p', x }); }
    else if (b?.t === 'h') { const x = clean(b.x, 200); if (x) out.push({ t: 'h', l: b.l === 3 || b.l === SMALL ? b.l : 2, x }); }
    else if (b?.t === 'ul' && Array.isArray(b.items)) {
      const items = b.items.slice(0, 200).map((i: unknown) => clean(i, 1000)).filter(Boolean);
      if (items.length) out.push({ t: 'ul', items, ...(b.ordered ? { ordered: true } : {}) });
    }
    else if (b?.t === 'img' && isUpload(b.src)) {
      const caption = clean(b.caption, 300);
      const wrap = b.wrap === 'left' || b.wrap === 'right' ? b.wrap : undefined;
      out.push({ t: 'img', src: b.src, alt: clean(b.alt, 200), ...(caption ? { caption } : {}), ...(wrap ? { wrap, ...(b.small ? { small: true } : {}) } : {}) });
    }
    else if (b?.t === 'btn') {
      const label = clean(b.label, 60);
      const href = String(b.href ?? '').trim().slice(0, 300);
      // Inside the site, a full web address, or the booking form — nothing else (no javascript: and the like).
      if (label && (href === 'book' || /^\/(?!\/)[^\s"'<>]*$/.test(href) || /^https?:\/\/[^\s"'<>]+$/i.test(href))) out.push({ t: 'btn', label, href });
    }
    else if (b?.t === 'note') { const x = clean(b.x, 1500); if (x) out.push({ t: 'note', x }); }
    // Images and tables of imported pages are not editable: they stay where they were, exactly as they were.
    else if (b?.t === 'img' || b?.t === 'table') out.push(b as Block);
  }
  return out;
}

/**
 * "Часті запитання" as sent by the editor ([{ q, a }] with plain-text answers) → stored items.
 * Pairs with an empty question or answer are dropped. Null = unreadable, so nothing gets wiped.
 */
export function readFaq(raw: string): { q: string; a: Block[] }[] | null {
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(parsed)) return null;
  return parsed.slice(0, 40).map((item) => ({
    q: clean(item?.q, 300),
    a: String(item?.a ?? '').slice(0, 4000).split(/\r?\n/).map((line) => clean(line, 2000)).filter(Boolean).map((x): Block => ({ t: 'p', x })),
  })).filter((f) => f.q && f.a.length);
}
