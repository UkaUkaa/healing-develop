/**
 * Tiny formatting for short texts typed in the admin panel (titles, leads):
 *   *текст* → accent colour, [текст](/адреса/) → link, {назва} → a value from `vars`.
 * Everything else is escaped, so the result is safe for set:html.
 */
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function fill(text: string, vars: Record<string, string | number> = {}): string {
  return text.replace(/\{([^{}]+)\}/g, (all, key: string) => (key.trim() in vars ? String(vars[key.trim()]) : all));
}

export function rich(text: string, vars: Record<string, string | number> = {}): string {
  return escape(fill(text, vars))
    .replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, '<a href="$2">$1</a>')
    .replace(/\*([^*]+)\*/g, '<em class="accent">$1</em>');
}

/** The same text without the marks — for attributes and plain places. */
export const plain = (text: string, vars: Record<string, string | number> = {}) =>
  fill(text, vars).replace(/\[([^\]]+)\]\(\/[^)\s]*\)/g, '$1').replace(/\*([^*]+)\*/g, '$1');
