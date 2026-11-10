/** Client side of SiteSearch: tolerant matching, grouped results, full keyboard support. */
interface Entry { k: 's' | 'd'; t: string; m: string; u: string; q: string }

const normalize = (s: string) =>
  s.toLowerCase().replace(/[’'ʼ`]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

/** Every query word must prefix-match some word of the entry (handles "мрт кол" → "МРТ колінного…"). */
function score(entry: Entry, words: string[]): number {
  const hay = entry.q.split(' ');
  const title = normalize(entry.t);
  let total = 0;
  for (const w of words) {
    let best = 0;
    for (const h of hay) {
      if (h === w) best = Math.max(best, 3);
      else if (h.startsWith(w)) best = Math.max(best, 2);
      else if (w.length >= 4 && h.includes(w)) best = Math.max(best, 1);
    }
    if (!best) return 0;
    total += best;
  }
  if (title.startsWith(words[0])) total += 3;
  return total;
}

function highlight(text: string, words: string[]) {
  const frag = document.createDocumentFragment();
  const lower = text.toLowerCase();
  let i = 0;
  const ranges: [number, number][] = [];
  words.forEach((w) => {
    const re = new RegExp(`(^|[\\s(«-])(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'giu');
    let m: RegExpExecArray | null;
    while ((m = re.exec(lower))) ranges.push([m.index + m[1].length, m.index + m[1].length + m[2].length]);
  });
  ranges.sort((a, b) => a[0] - b[0]);
  for (const [s, e] of ranges) {
    if (s < i) continue;
    frag.append(text.slice(i, s));
    const mark = document.createElement('mark');
    mark.textContent = text.slice(s, e);
    frag.append(mark);
    i = e;
  }
  frag.append(text.slice(i));
  return frag;
}

export function initSearch(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>('[data-search-input]')!;
  const panel = root.querySelector<HTMLElement>('[data-search-panel]')!;
  const list = root.querySelector<HTMLUListElement>('[data-search-list]')!;
  const empty = root.querySelector<HTMLElement>('[data-search-empty]')!;
  const status = root.querySelector<HTMLElement>('[data-search-status]')!;
  const form = root.querySelector<HTMLFormElement>('[data-search-form]')!;
  const index: Entry[] = JSON.parse(root.querySelector('[data-search-index]')!.textContent || '[]');

  let options: HTMLLIElement[] = [];
  let active = -1;

  const close = () => {
    panel.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  };

  const setActive = (i: number) => {
    options.forEach((o) => o.setAttribute('aria-selected', 'false'));
    active = i;
    const opt = options[i];
    if (opt) {
      opt.setAttribute('aria-selected', 'true');
      input.setAttribute('aria-activedescendant', opt.id);
      opt.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };

  const render = () => {
    const words = normalize(input.value).split(' ').filter(Boolean);
    list.replaceChildren();
    options = [];
    active = -1;
    if (!words.length) return close();

    const results = index
      .map((e) => ({ e, s: score(e, words) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s);
    const groups: [string, Entry[]][] = [
      ['Послуги', results.filter((r) => r.e.k === 's').slice(0, 6).map((r) => r.e)],
      ['Лікарі', results.filter((r) => r.e.k === 'd').slice(0, 6).map((r) => r.e)],
    ];
    groups.forEach(([label, entries]) => {
      if (!entries.length) return;
      const g = document.createElement('li');
      g.className = 'search__group';
      g.setAttribute('role', 'presentation');
      g.textContent = label;
      list.append(g);
      entries.forEach((e) => {
        const li = document.createElement('li');
        li.id = `${list.id}-${options.length}`;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        li.dataset.href = e.u;
        const title = document.createElement('span');
        title.append(highlight(e.t, words));
        const meta = document.createElement('small');
        meta.textContent = e.m;
        li.append(title, meta);
        li.addEventListener('mousedown', (ev) => ev.preventDefault());
        li.addEventListener('click', () => (location.href = e.u));
        list.append(li);
        options.push(li);
      });
    });

    empty.hidden = options.length > 0;
    panel.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    status.textContent = options.length ? `Знайдено: ${options.length}. Використовуйте стрілки для вибору.` : 'Нічого не знайдено';
  };

  input.addEventListener('input', render);
  input.addEventListener('focus', () => input.value && render());
  input.addEventListener('blur', () => setTimeout(close, 120));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (panel.hidden) render();
      setActive(Math.min(active + 1, options.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(Math.max(active - 1, 0));
    } else if (e.key === 'Escape') {
      if (!panel.hidden) {
        e.stopPropagation();
        close();
      } else input.value = '';
    }
  });
  form.addEventListener('submit', (e) => {
    const target = options[active] ?? options[0];
    if (target?.dataset.href) {
      e.preventDefault();
      location.href = target.dataset.href;
    }
  });
}
