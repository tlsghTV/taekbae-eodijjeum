/**
 * Layout fixes while the on-screen keyboard is open.
 *
 * Problem: scrolling while typing pushed the fixed bottom tab bar above the keyboard, covering the input.
 * Fix:
 *  1) While an input has focus (keyboard open), add 'kb-open' to <html> to hide the tab bar.
 *  2) Dragging outside the input while typing closes the keyboard, so the tab bar returns.
 *     (Bottom sheets are excluded because dragging closes the sheet there.)
 */
const TEXT_INPUT = 'input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea, [contenteditable="true"]';

function isTyping(): HTMLElement | null {
  const el = document.activeElement as HTMLElement | null;
  return el && el.matches(TEXT_INPUT) ? el : null;
}

export function watchKeyboard() {
  const root = document.documentElement;
  const sync = () => root.classList.toggle('kb-open', isTyping() !== null);

  document.addEventListener('focusin', sync);
  // Check after focus settles, to avoid flicker when focus moves to the next input
  document.addEventListener('focusout', () => setTimeout(sync, 0));

  let startY = 0;
  document.addEventListener(
    'touchstart',
    (e) => {
      startY = e.touches[0]?.clientY ?? 0;
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    (e) => {
      const input = isTyping();
      if (!input || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest(`${TEXT_INPUT}, [role="dialog"]`)) return;
      // Ignore light touches; close the keyboard only on a clear drag
      if (Math.abs((e.touches[0]?.clientY ?? 0) - startY) > 12) input.blur();
    },
    { passive: true },
  );
}
