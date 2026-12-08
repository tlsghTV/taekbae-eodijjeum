/**
 * Ads: banner only (no interstitials).
 *
 * Get an ad group ID from the Apps in Toss console and put it in your own .env.production:
 *   VITE_AD_BANNER_ID: banner (list type)
 * - In production builds, an empty value means no banner at all.
 * - The dev server (npm run dev) falls back to the official test ID.
 *   Testing with a real ID violates the ad policy, so keep real IDs in .env.production only.
 *
 * Policy notes (Toss Ads)
 * - One ad of a given format per screen, never right next to a button.
 * - Place banners between content sections, not in the middle of what the user is reading.
 */
import { TossAds, isMinVersionSupported } from '@apps-in-toss/web-framework';

// Test ID for the dev server only (empty in production builds, so it is not bundled)
const TEST_BANNER_ID = import.meta.env.DEV ? 'ait-ad-test-banner-id' : '';

function readId(value: unknown, testId: string): string | undefined {
  const id = typeof value === 'string' ? value.trim() : '';
  if (id) return id;
  return import.meta.env.DEV ? testId : undefined;
}

export const BANNER_AD_ID = readId(import.meta.env.VITE_AD_BANNER_ID, TEST_BANNER_ID);

/* ───────── Banner ───────── */

let bannerReady: Promise<boolean> | null = null;

/** Initializes the banner SDK once per app. Resolves false where unsupported. */
export function initBannerAds(): Promise<boolean> {
  if (bannerReady) return bannerReady;
  bannerReady = new Promise<boolean>((resolve) => {
    try {
      // Toss app versions below 5.241.0 have no banner API and may render a blank area
      const versionOk = isMinVersionSupported({ android: '5.241.0', ios: '5.241.0' });
      if (!BANNER_AD_ID || !versionOk || !TossAds.initialize.isSupported()) return resolve(false);
      TossAds.initialize({
        callbacks: {
          onInitialized: () => resolve(true),
          onInitializationFailed: (error) => {
            console.error('[ads] 배너 초기화 실패', error);
            resolve(false);
          },
        },
      });
    } catch (error) {
      console.error('[ads] 배너 초기화 실패', error);
      resolve(false);
    }
  });
  return bannerReady;
}
