import {
  Button,
  List,
  Paragraph,
  ProgressStep,
  ProgressStepper,
  TextButton,
  Top,
} from '@toss/tds-mobile';
import { adaptive } from '@toss/tds-colors';
import { ParcelRow } from '../components/ParcelRow.tsx';
import { ClipboardGuideCard, FeatureTips } from '../components/ClipboardFeature.tsx';
import { AdBanner } from '../components/AdBanner.tsx';
import { HomeShortcutGuide, useHomeShortcutGuide } from '../components/HomeShortcutGuide.tsx';
import type { ClipboardWatch } from '../lib/clipboardWatch.ts';
import { haptic } from '../lib/native.ts';
import { findCarrier } from '../lib/carriers.ts';
import { noRecordInfo, parcelName, type SavedParcel } from '../lib/parcels.ts';
import { STATUS_META, formatRelative, isDemoMode } from '../lib/tracking.ts';
import './HomeTab.css';

type Props = {
  parcels: SavedParcel[];
  loaded: boolean;
  refreshing: boolean;
  /** When everything was last refreshed */
  checkedAt: string | null;
  onRefresh: () => Promise<void>;
  onOpen: (id: string) => void;
  onGoSearch: () => void;
  clipboard: ClipboardWatch;
  onEnableClipboard: () => void;
};

const STEPS = ['접수', '이동', '출발', '도착'];

/** Closest to arrival first: out for delivery > in transit > accepted > not checked */
function urgency(p: SavedParcel) {
  if (p.lastStatus === 'exception') return 4;
  return p.lastStatus ? STATUS_META[p.lastStatus].step : -1;
}

export function HomeTab({
  parcels,
  loaded,
  refreshing,
  checkedAt,
  onRefresh,
  onOpen,
  onGoSearch,
  clipboard,
  onEnableClipboard,
}: Props) {
  const active = parcels.filter((p) => p.lastStatus !== 'delivered').sort((a, b) => urgency(b) - urgency(a));
  const todayCount = active.filter((p) => p.lastStatus === 'out_for_delivery').length;
  const featured = active[0];
  const rest = active.slice(1);

  const shortcutGuide = useHomeShortcutGuide(loaded && parcels.length > 0);
  const shortcut = shortcutGuide.show ? <HomeShortcutGuide onDismiss={shortcutGuide.dismiss} /> : null;

  const guide = clipboard.showGuide ? (
    <ClipboardGuideCard onEnable={onEnableClipboard} onDismiss={clipboard.dismissGuide} />
  ) : null;

  const tips = (limit?: number) => (
    <section className="card" aria-labelledby="tips-title">
      <h2 className="card-title" id="tips-title">
        이렇게 쓰면 편해요
      </h2>
      <FeatureTips limit={limit} />
    </section>
  );

  if (loaded && active.length === 0) {
    return (
      <div className="screen with-tabbar">
        <Top title={<Top.TitleParagraph size={22}>지금 오고 있는 택배가 없어요</Top.TitleParagraph>} />
        {guide ?? (
          <section className="card home-empty">
            <span className="tf home-empty-emoji" aria-hidden="true">📭</span>
            <Paragraph typography="t5" color={adaptive.grey700} textAlign="center">
              <Paragraph.Text>
                {clipboard.autoEnabled ? (
                  <>
                    송장번호를 복사하고 앱을 열면
                    <br />
                    바로 조회할 수 있게 찾아드릴게요
                  </>
                ) : (
                  <>
                    송장번호를 조회하면 배송 상황을
                    <br />
                    홈에서 한눈에 보여드릴게요
                  </>
                )}
              </Paragraph.Text>
            </Paragraph>
            <Button size="large" display="block" onClick={onGoSearch}>
              송장번호 조회하기
            </Button>
          </section>
        )}
        {!guide && shortcut}
        {/* Ad above the tips card, separated from the buttons above by card spacing */}
        <AdBanner />
        {tips()}
      </div>
    );
  }

  return (
    <div className="screen with-tabbar">
      <Top
        title={<Top.TitleParagraph size={22}>오고 있는 택배 {active.length}개</Top.TitleParagraph>}
        subtitleBottom={
          <Top.SubtitleParagraph>
            {todayCount > 0 ? `오늘 도착 예정 ${todayCount}개` : '오늘 도착 예정인 택배는 아직 없어요'}
          </Top.SubtitleParagraph>
        }
      />

      <div className="home-refresh">
        <Paragraph typography="t7" color={adaptive.grey600}>
          <Paragraph.Text>
            {refreshing ? '최신 배송 상황을 확인하고 있어요' : checkedAt ? `${formatRelative(checkedAt)} 확인했어요` : ''}
          </Paragraph.Text>
        </Paragraph>
        <TextButton
          size="small"
          variant="clear"
          disabled={refreshing}
          onClick={() => {
            void haptic('tickWeak');
            void onRefresh();
          }}
          css={{ color: adaptive.blue500, minHeight: 44, whiteSpace: 'nowrap' }}
        >
          모두 새로고침
        </TextButton>
      </div>

      {featured && <FeaturedCard parcel={featured} onOpen={onOpen} />}

      {rest.length > 0 && (
        <section className="card" aria-labelledby="moving-title">
          <h2 className="card-title" id="moving-title">
            이동 중인 택배
          </h2>
          <List>
            {rest.map((p) => (
              <ParcelRow key={p.id} parcel={p} onOpen={onOpen} />
            ))}
          </List>
        </section>
      )}

      {/* One guide card at a time: auto-detect first, then add-to-home-screen */}
      {guide ?? shortcut}

      {/* Ad above the tips card: after the parcel cards and list, before the tips */}
      <AdBanner />
      {tips(3)}

      {isDemoMode && (
        <div className="canvas-note">
          <Paragraph typography="t7" color={adaptive.grey500}>
            <Paragraph.Text>지금은 예시 데이터로 보여드리고 있어요</Paragraph.Text>
          </Paragraph>
        </div>
      )}
    </div>
  );
}

function FeaturedCard({ parcel, onOpen }: { parcel: SavedParcel; onOpen: (id: string) => void }) {
  const meta = parcel.lastStatus ? STATUS_META[parcel.lastStatus] : undefined;
  const carrier = findCarrier(parcel.carrierId);
  const noRecord = noRecordInfo(parcel);
  return (
    <button type="button" className="card home-card" onClick={() => onOpen(parcel.id)}>
      <div className="home-card-head">
        <span className="tf home-card-emoji" aria-hidden="true">
          {meta?.emoji ?? '📦'}
        </span>
        <div className="home-card-titles">
          <Paragraph typography="t7" color={adaptive.grey600} className="home-card-name">
            <Paragraph.Text>
              {/* Without a nickname the name already contains the carrier, so show it once */}
              {parcel.nickname ? `${parcel.nickname} · ${carrier?.name ?? ''}` : parcelName(parcel, carrier?.name)}
            </Paragraph.Text>
          </Paragraph>
          <Paragraph typography="t4" fontWeight="bold" color={adaptive.grey900}>
            <Paragraph.Text>{meta?.headline ?? noRecord?.title ?? '배송 정보를 확인하고 있어요'}</Paragraph.Text>
          </Paragraph>
        </div>
      </div>
      {!parcel.lastEvent && noRecord && (
        <Paragraph typography="t6" color={adaptive.grey700} className="home-card-event">
          <Paragraph.Text>{noRecord.detail}</Paragraph.Text>
        </Paragraph>
      )}
      {parcel.lastEvent && (
        <Paragraph typography="t6" color={adaptive.grey700} className="home-card-event">
          <Paragraph.Text>
            {parcel.lastEvent}
            {parcel.updatedAt ? ` · ${formatRelative(parcel.updatedAt)}` : ''}
          </Paragraph.Text>
        </Paragraph>
      )}
      {meta && (
        <div className="home-card-stepper">
          <ProgressStepper variant="compact" activeStepIndex={meta.step} paddingTop="default">
            {STEPS.map((s) => (
              <ProgressStep key={s} title={s} />
            ))}
          </ProgressStepper>
        </div>
      )}
    </button>
  );
}
