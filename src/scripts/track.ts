/**
 * Events for analytics (Tag Manager / GA4), if a counter is connected in the admin panel.
 * Only the fact of the action is sent — never a name, a phone number or a comment.
 */
export function track(event: string, params: Record<string, string> = {}) {
  const w = window as unknown as { dataLayer?: unknown[] };
  if (Array.isArray(w.dataLayer)) w.dataLayer.push({ event, ...params });
}
