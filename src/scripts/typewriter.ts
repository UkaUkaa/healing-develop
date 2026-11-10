/**
 * Animated placeholder for search fields: types an example query, holds, erases, types the next one.
 *
 * Usage: <input data-typewriter='["МРТ коліна","невролог"]' data-typewriter-prefix="Напр.: " placeholder="…static fallback…">
 * - Pauses while the field is focused or filled, off-screen, or the tab is hidden.
 * - prefers-reduced-motion: keeps the static placeholder.
 * - The <label>/aria-label stays static, so screen readers are not spammed by the animation.
 */
const TYPE_MS = 75;
const ERASE_MS = 35;
const HOLD_MS = 1700;
const GAP_MS = 350;
const CARET = '|';

function animate(input: HTMLInputElement) {
  let phrases: string[] = [];
  try {
    phrases = JSON.parse(input.dataset.typewriter ?? '[]');
  } catch {
    return;
  }
  if (!phrases.length) return;

  const prefix = input.dataset.typewriterPrefix ?? '';
  const fallback = input.placeholder;
  let phrase = 0;
  let chars = 0;
  let erasing = false;
  let timer: number | undefined;
  let visible = true;

  const active = () => visible && !document.hidden && document.activeElement !== input && !input.value;

  const render = (caret: boolean) => {
    input.placeholder = prefix + phrases[phrase].slice(0, chars) + (caret ? CARET : '');
  };

  const tick = () => {
    window.clearTimeout(timer);
    if (!active()) {
      input.placeholder = fallback;
      return;
    }
    const text = phrases[phrase];
    if (!erasing) {
      chars++;
      render(true);
      if (chars >= text.length) {
        erasing = true;
        // hold with a blinking caret
        let blinks = 0;
        const blink = () => {
          if (!active()) return tick();
          render(blinks % 2 === 0);
          blinks++;
          timer = blinks * 425 < HOLD_MS ? window.setTimeout(blink, 425) : window.setTimeout(tick, 425);
        };
        timer = window.setTimeout(blink, 425);
        return;
      }
      timer = window.setTimeout(tick, TYPE_MS + Math.random() * 60);
    } else {
      chars--;
      render(true);
      if (chars <= 0) {
        erasing = false;
        phrase = (phrase + 1) % phrases.length;
        timer = window.setTimeout(tick, GAP_MS);
        return;
      }
      timer = window.setTimeout(tick, ERASE_MS);
    }
  };

  const restart = () => {
    window.clearTimeout(timer);
    if (active()) timer = window.setTimeout(tick, GAP_MS);
    else input.placeholder = fallback;
  };

  input.addEventListener('focus', restart);
  input.addEventListener('blur', restart);
  input.addEventListener('input', restart);
  document.addEventListener('visibilitychange', restart);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    restart();
  }).observe(input);
}

export function initTypewriters() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll<HTMLInputElement>('input[data-typewriter]').forEach(animate);
}
