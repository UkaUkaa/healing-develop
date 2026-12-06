/**
 * Article text travels between the editor and the database as one flat list of blocks
 * (paragraph, heading, list). On the site it is stored as "intro + sections with titles",
 * the shape the page templates already render.
 */
import type { Block, Section } from '@/lib/content';

type Body = { intro?: Block[]; sections?: Section[] };

export function toFlat({ intro = [], sections = [] }: Body): Block[] {
  const top = Math.min(2, ...sections.map((s) => s.level));
  return [
    ...intro,
    ...sections.flatMap((s) => [
      { t: 'h' as const, l: s.level <= Math.max(2, top) ? 2 : 3, x: s.title },
      ...s.blocks.map((b) => (b.t === 'h' ? { ...b, l: 3 } : b)),
    ]),
  ];
}

export function fromFlat(blocks: Block[]): { intro: Block[]; sections: Section[] } {
  const intro: Block[] = [];
  const sections: Section[] = [];
  for (const b of blocks) {
    if (b.t === 'h') sections.push({ title: b.x, kind: 'text', level: b.l === 3 ? 3 : 2, blocks: [] });
    else (sections.at(-1)?.blocks ?? intro).push(b);
  }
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
    else if (b?.t === 'h') { const x = clean(b.x, 200); if (x) out.push({ t: 'h', l: b.l === 3 ? 3 : 2, x }); }
    else if (b?.t === 'ul' && Array.isArray(b.items)) {
      const items = b.items.slice(0, 200).map((i: unknown) => clean(i, 1000)).filter(Boolean);
      if (items.length) out.push({ t: 'ul', items, ...(b.ordered ? { ordered: true } : {}) });
    }
    // Images and tables are not editable yet: keep them exactly as they were.
    else if (b?.t === 'img' || b?.t === 'table') out.push(b as Block);
  }
  return out;
}
