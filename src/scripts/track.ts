/**
 * Events for analytics, if a counter is connected in the admin panel. Only the fact of the action
 * is sent — never a visitor's name, phone number or comment.
 *
 * With Tag Manager the event goes to its dataLayer and the container decides what to do with it
 * (GA4 events, Ads conversions). Without it the page loads gtag.js directly (see BaseLayout), and then
 * the event goes to GA4 by gtag('event'), plus a Google Ads conversion when one is set for it.
 * Exactly one of the two ways is used, so an action is never counted twice.
 */
export type TrackEvent = 'booking_click' | 'booking_sent' | 'phone_click' | 'viber_click';

interface TrackConfig { mode: 'gtm' | 'gtag'; conversions: Partial<Record<TrackEvent, string>> }

export function track(event: TrackEvent, params: Record<string, string> = {}) {
  const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; healingTrack?: TrackConfig };
  const cfg = w.healingTrack;
  if (!cfg) return;
  if (cfg.mode === 'gtm') {
    w.dataLayer?.push({ event, ...params });
    return;
  }
  if (typeof w.gtag !== 'function') return;
  w.gtag('event', event, params);
  const sendTo = cfg.conversions[event];
  if (sendTo) w.gtag('event', 'conversion', { send_to: sendTo });
}
