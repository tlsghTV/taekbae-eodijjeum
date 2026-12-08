/**
 * Blocks pinch zoom and double-tap zoom.
 * user-scalable=no in index.html is ignored by iOS Safari and some WebViews, so events are blocked too.
 * One-finger scrolling still works. (The CSS part is touch-action in index.css.)
 */
export function preventZoom() {
  // iOS (WebKit) pinch gesture events
  const block = (e: Event) => e.preventDefault();
  document.addEventListener('gesturestart', block, { passive: false });
  document.addEventListener('gesturechange', block, { passive: false });
  document.addEventListener('gestureend', block, { passive: false });

  // Two or more moving fingers are treated as a zoom attempt
  document.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 1) e.preventDefault();
    },
    { passive: false },
  );

  // Double-tap zoom is blocked in CSS (touch-action: manipulation); blocking it here would swallow quick second taps on buttons
}
