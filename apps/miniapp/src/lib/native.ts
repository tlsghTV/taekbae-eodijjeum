/**
 * Safe wrappers around Apps in Toss SDK calls.
 * Every call is wrapped in try/catch so a failure never breaks the UI flow.
 */
import {
  Analytics,
  GetClipboardTextPermissionError,
  SetClipboardTextPermissionError,
  Storage,
  generateHapticFeedback,
  getClipboardText,
  setClipboardText,
  share,
  openURL,
  getPlatformOS,
} from '@apps-in-toss/web-framework';

/** true on iOS (false if unknown) */
export function isIOS(): boolean {
  try {
    return getPlatformOS() === 'ios';
  } catch {
    return false;
  }
}

/**
 * Logs a usage event (Apps in Toss console event log). Never include personal data or tracking numbers.
 * Fails silently.
 */
export function logEvent(name: string, params: Record<string, string | number | boolean> = {}) {
  if (import.meta.env.DEV) console.debug('[event]', name, JSON.stringify(params));
  try {
    void Analytics.log({ log_name: name, log_type: 'event', params: { os: isIOS() ? 'ios' : 'android', ...params } }).catch(
      () => undefined,
    );
  } catch {
    /* unsupported environment */
  }
}

type HapticType = Parameters<typeof generateHapticFeedback>[0]['type'];

export async function haptic(type: HapticType) {
  try {
    await generateHapticFeedback({ type });
  } catch {
    /* ignore in unsupported environments */
  }
}

/**
 * Reads clipboard text. Returns null without permission or on failure.
 * getClipboardText throws GetClipboardTextPermissionError right away when permission is missing.
 * askPermission: true only for direct user actions (paste, turning on auto-detect).
 *   Only then is the prompt shown, then the read is retried. Automatic checks never prompt.
 */
export async function readClipboard({ askPermission = false } = {}): Promise<string | null> {
  try {
    return await getClipboardText();
  } catch (error) {
    if (!askPermission || !(error instanceof GetClipboardTextPermissionError)) return null;
  }
  try {
    const result = await getClipboardText.openPermissionDialog();
    if (result !== 'allowed') return null;
    return await getClipboardText();
  } catch {
    return null;
  }
}

/** Copying is always user-initiated, so request permission if needed and retry */
export async function copyText(text: string): Promise<boolean> {
  try {
    await setClipboardText(text);
    return true;
  } catch (error) {
    if (error instanceof SetClipboardTextPermissionError) {
      try {
        if ((await setClipboardText.openPermissionDialog()) === 'allowed') {
          await setClipboardText(text);
          return true;
        }
      } catch {
        /* fall back to the browser clipboard below */
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
}

export async function shareText(message: string): Promise<boolean> {
  try {
    await share({ message });
    return true;
  } catch {
    return false;
  }
}

export async function callPhone(phone: string) {
  try {
    await openURL(`tel:${phone.replace(/[^0-9]/g, '')}`);
  } catch {
    /* noop */
  }
}

export async function storageGet<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await Storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function storageSet<T>(key: string, value: T) {
  try {
    await Storage.setItem(key, JSON.stringify(value));
  } catch {
    /* noop */
  }
}
