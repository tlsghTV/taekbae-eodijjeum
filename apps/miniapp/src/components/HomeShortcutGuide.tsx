import { useEffect, useState } from 'react';
import { Paragraph, TextButton } from '@toss/tds-mobile';
import { adaptive } from '@toss/tds-colors';
import { isIOS, logEvent, storageGet, storageSet } from '../lib/native.ts';
import androidImage from '../assets/home-shortcut-android.svg';
import iosImage from '../assets/home-shortcut-ios.svg';
import './HomeShortcutGuide.css';

const DISMISS_KEY = 'homeShortcutGuideDismissed';

/**
 * "Add to home screen" guide card.
 * Apps in Toss has no SDK function for this, so the card only explains the "more" menu in the top bar.
 * Shown only after the user has tracked at least one parcel.
 */
export function useHomeShortcutGuide(hasUsed: boolean) {
  const [dismissed, setDismissed] = useState<boolean | null>(null);
  useEffect(() => {
    void storageGet(DISMISS_KEY, false).then(setDismissed);
  }, []);
  const show = hasUsed && dismissed === false;
  useEffect(() => {
    if (show) logEvent('shortcut_guide_shown');
  }, [show]);
  const dismiss = () => {
    setDismissed(true);
    void storageSet(DISMISS_KEY, true);
    logEvent('shortcut_guide_dismiss');
  };
  return { show, dismiss };
}

export function HomeShortcutGuide({ onDismiss }: { onDismiss: () => void }) {
  const ios = isIOS();
  const steps = [
    '오른쪽 위 더보기(점 세 개)를 눌러요',
    "'홈 화면에 추가하기'를 골라요",
    ios ? '나오는 안내대로 추가하면 끝이에요' : "'추가'를 누르면 끝이에요",
  ];
  return (
    <section className="hs-guide" aria-labelledby="hs-guide-title">
      <Paragraph typography="t4" fontWeight="bold" color={adaptive.grey900} id="hs-guide-title">
        <Paragraph.Text>홈 화면에 추가하면 바로 열 수 있어요</Paragraph.Text>
      </Paragraph>
      <Paragraph typography="t6" color={adaptive.grey700} className="hs-guide-desc">
        <Paragraph.Text>토스를 거치지 않고 아이콘 한 번에 택배를 확인해요</Paragraph.Text>
      </Paragraph>
      <img
        className="hs-guide-image"
        src={ios ? iosImage : androidImage}
        width={335}
        height={200}
        alt={`홈 화면에 추가하는 방법: ${steps.join(', ')}`}
      />
      <ol className="hs-guide-steps">
        {steps.map((s, i) => (
          <li key={s}>
            <span className="hs-guide-num" aria-hidden="true">
              {i + 1}
            </span>
            <Paragraph typography="t6" color={adaptive.grey700}>
              <Paragraph.Text>{s}</Paragraph.Text>
            </Paragraph>
          </li>
        ))}
      </ol>
      <div className="hs-guide-actions">
        <TextButton size="medium" variant="clear" onClick={onDismiss} css={{ color: adaptive.grey600, minHeight: 44 }}>
          이 안내 그만 보기
        </TextButton>
      </div>
    </section>
  );
}
