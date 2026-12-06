/** Global enhancements loaded on every page (≈ a few KB). Page-specific scripts live with their components. */
import { initNavigation } from './navigation';
import { initBooking } from './booking/form';
import { initTypewriters } from './typewriter';
import { track } from './track';

function initReveal() {
  const items = document.querySelectorAll<HTMLElement>('[data-reveal]');
  if (!items.length) return;
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
  );
  items.forEach((el) => io.observe(el));
}

/** Hide the mobile call/book bar while the footer or an inline booking form is on screen. */
function initMobileBar() {
  const bar = document.querySelector<HTMLElement>('[data-mobile-bar]');
  if (!bar) return;
  const targets = document.querySelectorAll('.site-footer, [data-inline-booking]');
  const visible = new Set<Element>();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
    bar.classList.toggle('is-hidden', visible.size > 0);
  });
  targets.forEach((t) => io.observe(t));
}

initNavigation();
initBooking();
initReveal();
initMobileBar();
initTypewriters();

// Calls and chats are counted for analytics; see src/scripts/track.ts.
document.addEventListener('click', (e) => {
  const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="tel:"], a[href^="viber:"]');
  if (link) track(link.href.startsWith('tel:') ? 'phone_click' : 'viber_click', { page: location.pathname });
});
