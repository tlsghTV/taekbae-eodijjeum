import { useCallback, useEffect, useRef, useState } from 'react';
import { findInvoices, type FoundInvoice } from './invoiceParser.ts';
import { isIOS, logEvent, readClipboard, storageGet, storageSet } from './native.ts';

const KEY_AUTO = 'clipboardAuto.v1';
const KEY_GUIDE = 'clipboardGuideDismissed.v1';
const KEY_LAST = 'clipboardLastSeen.v1';

type Options = {
  /** Whether saved parcels have finished loading */
  ready: boolean;
  /** Tracking numbers already saved; never suggested again */
  knownInvoices: string[];
  onFound: (list: FoundInvoice[]) => void;
};

/**
 * "Auto-detect copied tracking numbers".
 * Only when the user has turned it on, the clipboard is checked when the app opens or comes back.
 * The same text is suggested once, and saved numbers are skipped.
 */
export function useClipboardWatch({ ready, knownInvoices, onFound }: Options) {
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [autoEnabled, setAutoEnabled] = useState(false);
  const [guideDismissed, setGuideDismissed] = useState(false);
  const lastSeen = useRef<string>('');
  const known = useRef<string[]>(knownInvoices);
  const found = useRef(onFound);
  useEffect(() => {
    known.current = knownInvoices;
    found.current = onFound;
  });

  useEffect(() => {
    void Promise.all([
      storageGet<boolean>(KEY_AUTO, false),
      storageGet<boolean>(KEY_GUIDE, false),
      storageGet<string>(KEY_LAST, ''),
    ]).then(([auto, dismissed, last]) => {
      setAutoEnabled(auto);
      setGuideDismissed(dismissed);
      lastSeen.current = last;
      setSettingsLoaded(true);
    });
  }, []);

  /** Checks the clipboard. Returns false without permission or on failure */
  const check = useCallback(async (force = false): Promise<boolean> => {
    // force = the moment the user turns it on; only then show the permission prompt
    const text = await readClipboard({ askPermission: force });
    if (text === null) return false;
    const list = findInvoices(text).filter((f) => !known.current.includes(f.invoice));
    const key = list.map((f) => f.invoice).join(',');
    if (list.length === 0 || (!force && key === lastSeen.current)) return true;
    lastSeen.current = key;
    void storageSet(KEY_LAST, key);
    logEvent('clipboard_found', { count: list.length, trigger: force ? 'enable' : 'auto' });
    found.current(list);
    return true;
  }, []);

  // Check on app open, and on Android also when returning from another app.
  // iOS may show an "Allow Paste" prompt on every read, so read only once on open.
  useEffect(() => {
    if (!ready || !settingsLoaded || !autoEnabled) return;
    void check();
    if (isIOS()) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [ready, settingsLoaded, autoEnabled, check]);

  /** Turn on: the first time clipboard permission is requested */
  const enable = useCallback(async () => {
    const ok = await check(true);
    logEvent('clipboard_auto_on', { allowed: ok });
    if (!ok) return false;
    setAutoEnabled(true);
    void storageSet(KEY_AUTO, true);
    return true;
  }, [check]);

  const disable = useCallback(() => {
    logEvent('clipboard_auto_off');
    setAutoEnabled(false);
    void storageSet(KEY_AUTO, false);
  }, []);

  const dismissGuide = useCallback(() => {
    setGuideDismissed(true);
    void storageSet(KEY_GUIDE, true);
  }, []);

  return {
    settingsLoaded,
    autoEnabled,
    /** Whether to show the intro card */
    showGuide: settingsLoaded && !autoEnabled && !guideDismissed,
    enable,
    disable,
    dismissGuide,
  };
}

export type ClipboardWatch = ReturnType<typeof useClipboardWatch>;
