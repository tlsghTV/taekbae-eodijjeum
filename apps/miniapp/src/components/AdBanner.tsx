import { useEffect, useRef, useState } from 'react';
import { TossAds } from '@apps-in-toss/web-framework';
import { BANNER_AD_ID, initBannerAds } from '../lib/ads.ts';

/**
 * One banner ad slot. Use at most one per screen (two of the same format on one screen violates the ad policy).
 * Takes no space when there is no ad ID, the environment does not support ads, or no ad is available.
 */
export function AdBanner() {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    let alive = true;
    void initBannerAds().then((ok) => alive && setReady(ok));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || !ref.current || !BANNER_AD_ID) return;
    let slot: { destroy: () => void } | undefined;
    try {
      if (!TossAds.attachBanner.isSupported()) return;
      slot = TossAds.attachBanner(BANNER_AD_ID, ref.current, {
        theme: 'auto',
        tone: 'blackAndWhite',
        variant: 'card', // side margins and rounded corners, to match the cards on the gray background
        callbacks: {
          onNoFill: () => setEmpty(true),
          onAdFailedToRender: (payload) => {
            console.error('[ads] 배너 렌더링 실패', payload.error.message);
            setEmpty(true);
          },
        },
      });
    } catch (error) {
      console.error('[ads] 배너 부착 실패', error);
      setEmpty(true);
    }
    return () => slot?.destroy();
  }, [ready]);

  if (!BANNER_AD_ID || !ready || empty) return null;
  // Leave it empty at 100% width (per the ad guide); height follows the ad, which may change with disclaimers or line wraps
  return <div ref={ref} style={{ width: '100%', margin: '0 0 12px' }} />;
}
