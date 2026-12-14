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

// Calls, chats and booking buttons are counted for analytics; see src/scripts/track.ts.
// Capture phase: the booking dialog cancels the button's navigation, and the count must not depend on it.
document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement;
  const book = target.closest<HTMLElement>('[data-book]');
  if (book) {
    track('booking_click', { source: book.dataset.source || 'other', page: location.pathname,
      ...(book.dataset.service ? { service: book.dataset.service } : {}), ...(book.dataset.doctor ? { doctor: book.dataset.doctor } : {}) });
    return;
  }
  const link = target.closest<HTMLAnchorElement>('a[href^="tel:"], a[href^="viber:"]');
  if (!link) return;
  if (link.href.startsWith('tel:')) track('phone_click', { number: link.href.slice(4).replace(/[^\d+]/g, ''), page: location.pathname });
  else track('viber_click', { page: location.pathname });
}, true);
