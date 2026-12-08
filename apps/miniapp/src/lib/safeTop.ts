import { SafeArea } from '@apps-in-toss/web-framework';
import { isIOS } from './native.ts';

/**
 * Exposes top and bottom insets as CSS variables.
 *
 * --nav-top: height of the Toss navigation bar that overlaps the WebView.
 *   - iOS: #root is pushed down by this height so titles and buttons do not overlap the bar.
 *   - Android: the Toss app already draws the mini-app below the bar. Adding the SDK value (status bar height)
 *     again left an empty gap (about 36px on a real device), so it is 0.
 *
 * --app-safe-bottom: space to leave below the tab bar and bottom buttons.
 *   - iOS: the screen extends under the home indicator, so use the SDK value.
 *   - Android: the Toss app places the mini-app above the system navigation bar.
 *     The SDK still reports the bar height (40-50px), which left an empty gap under the tab bar
 *     (checked on a real device), so it is 0 on Android.
 *
 * Values differ per device and orientation, so the SDK value is subscribed to.
 */
export function watchSafeTop() {
  const ios = isIOS();
  const root = document.documentElement.style;
  const apply = (insets: { top?: number; bottom?: number } | undefined) => {
    const top = ios ? Math.max(0, insets?.top ?? 0) : 0;
    // Clamp near the iOS maximum (34px) so an abnormal value never makes the tab bar float
    const bottom = ios ? Math.min(40, Math.max(0, insets?.bottom ?? 0)) : 0;
    root.setProperty('--nav-top', `${top}px`);
    root.setProperty('--app-safe-bottom', `${bottom}px`);
  };
  try {
    apply(SafeArea.get());
  } catch {
    apply(undefined);
  }
  try {
    SafeArea.subscribe({ onEvent: (insets) => apply(insets) });
  } catch {
    /* 0 when the SDK is unavailable (e.g. browser preview) */
  }
}
