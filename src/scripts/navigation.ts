/** Header: scrolled state, mega menu (hover intent + click + keyboard), mobile dialog menu. */

export function initNavigation() {
  const header = document.querySelector<HTMLElement>('[data-header]');
  if (!header) return;

  // Scrolled state (cheap: IntersectionObserver on a sentinel instead of scroll listeners)
  const sentinel = document.createElement('div');
  sentinel.setAttribute('aria-hidden', 'true');
  sentinel.style.cssText = 'position:absolute;top:0;height:1px;width:1px;pointer-events:none';
  document.body.prepend(sentinel);
  new IntersectionObserver(([e]) => header.classList.toggle('is-scrolled', !e.isIntersecting)).observe(sentinel);

  initMega(header);
  initMobileMenu();
}

function initMega(header: HTMLElement) {
  const trigger = header.querySelector<HTMLButtonElement>('[data-mega-trigger]');
  const item = header.querySelector<HTMLElement>('[data-mega-item]');
  const panel = header.querySelector<HTMLElement>('[data-mega-panel]');
  if (!trigger || !panel || !item) return;

  let closeTimer: number | undefined;
  let openTimer: number | undefined;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');

  const setOpen = (open: boolean, focusFirst = false) => {
    window.clearTimeout(closeTimer);
    window.clearTimeout(openTimer);
    if (open === !panel.hidden) return;
    panel.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    header.classList.toggle('is-mega-open', open);
    if (open && focusFirst) panel.querySelector<HTMLAnchorElement>('a')?.focus();
  };

  trigger.addEventListener('click', () => setOpen(panel.hidden !== false));

  const scheduleOpen = () => {
    if (!canHover.matches) return;
    window.clearTimeout(closeTimer);
    openTimer = window.setTimeout(() => setOpen(true), 120);
  };
  const scheduleClose = () => {
    if (!canHover.matches) return;
    window.clearTimeout(openTimer);
    closeTimer = window.setTimeout(() => setOpen(false), 220);
  };
  item.addEventListener('pointerenter', scheduleOpen);
  item.addEventListener('pointerleave', scheduleClose);
  panel.addEventListener('pointerenter', () => window.clearTimeout(closeTimer));
  panel.addEventListener('pointerleave', scheduleClose);

  trigger.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true, true);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) {
      setOpen(false);
      trigger.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (!panel.hidden && !header.contains(e.target as Node)) setOpen(false);
  });
  // Close when focus leaves the header entirely
  header.addEventListener('focusout', (e) => {
    const next = e.relatedTarget as Node | null;
    if (next && !header.contains(next)) setOpen(false);
  });
}

function initMobileMenu() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-mobile-menu]');
  const openBtn = document.querySelector<HTMLButtonElement>('[data-mobile-open]');
  if (!dialog || !openBtn || typeof dialog.showModal !== 'function') return;

  openBtn.addEventListener('click', () => {
    dialog.showModal();
    openBtn.setAttribute('aria-expanded', 'true');
    document.documentElement.style.overflow = 'hidden';
  });
  dialog.addEventListener('close', () => {
    openBtn.setAttribute('aria-expanded', 'false');
    document.documentElement.style.overflow = '';
  });
  dialog.querySelector('[data-mobile-close]')?.addEventListener('click', () => dialog.close());
  // Click on backdrop
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  // Close after navigating to an in-page anchor or opening booking
  dialog.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('a');
    if (a && (a.hasAttribute('data-book') || a.getAttribute('href')?.includes('#'))) dialog.close();
  });
}
