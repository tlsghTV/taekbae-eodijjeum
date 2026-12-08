import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BottomSheet,
  Button,
  CTAButton,
  FixedBottomCTA,
  Paragraph,
  ProgressStep,
  ProgressStepper,
  Result,
  Skeleton,
  TextButton,
  TextField,
  Top,
  useToast,
} from '@toss/tds-mobile';
import { adaptive } from '@toss/tds-colors';
import { alternativeCarriers, findCarrier, formatInvoice } from '../lib/carriers.ts';
import type { SavedParcel, useParcels } from '../lib/parcels.ts';
import {
  STATUS_META,
  TrackingError,
  fetchTracking,
  formatEventTime,
  formatRelative,
  cooldownLeft,
  formatCooldown,
  type TrackingResult,
} from '../lib/tracking.ts';
import { callPhone, copyText, haptic, shareText } from '../lib/native.ts';
import { AdBanner } from '../components/AdBanner.tsx';
import './DetailScreen.css';

type Props = {
  parcel: SavedParcel;
  store: ReturnType<typeof useParcels>;
  onClose: () => void;
  /** Called when records are found under another carrier, to switch to it */
  onCarrierFound: (parcel: SavedParcel, carrierId: string) => void;
};

type State =
  | { kind: 'loading' }
  | { kind: 'ok'; data: TrackingResult }
  | { kind: 'error'; error: TrackingError };

const STEPS = ['접수', '이동', '출발', '도착'];

export function DetailScreen({ parcel, store, onClose, onCarrierFound }: Props) {
  const { openToast } = useToast();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [draftName, setDraftName] = useState(parcel.nickname ?? '');
  const hasData = useRef(false);
  /** When the last result was fetched (for the refresh cooldown) */
  const lastUpdatedAt = useRef<string | undefined>(undefined);
  const celebrated = useRef(false);
  const carrier = findCarrier(parcel.carrierId);
  const { update, remove, restore } = store;
  /** Latest parcel value during a lookup, without recreating load() */
  const parcelRef = useRef(parcel);
  useEffect(() => {
    parcelRef.current = parcel;
  });
  const [searchingOthers, setSearchingOthers] = useState(false);

  const load = useCallback(
    async (isRefresh: boolean) => {
      // Do not ask again within the cooldown (saves tracking API calls)
      if (isRefresh && lastUpdatedAt.current) {
        const left = cooldownLeft(lastUpdatedAt.current);
        if (left > 0) {
          openToast(`이미 최신 정보예요. ${formatCooldown(left)} 뒤에 다시 확인할 수 있어요`, { higherThanCTA: true });
          return;
        }
      }
      if (isRefresh) setRefreshing(true);
      try {
        const data = await fetchTracking(parcel.carrierId, parcel.invoice);
        hasData.current = true;
        lastUpdatedAt.current = data.updatedAt;
        setState({ kind: 'ok', data });
        update(parcel.id, {
          lastStatus: data.status,
          lastEvent: data.events[0]?.description,
          updatedAt: data.updatedAt,
          notFoundSince: undefined,
        });
        if (data.status === 'delivered' && !celebrated.current) {
          celebrated.current = true;
          void haptic('confetti');
        } else if (isRefresh) {
          void haptic('tickWeak');
          openToast('최신 배송 정보를 불러왔어요', { higherThanCTA: true });
        }
      } catch (e) {
        const error = e instanceof TrackingError ? e : new TrackingError('server', '잠시 후 다시 시도해주세요');
        if (error.reason === 'not_found' && !isRefresh && !hasData.current) {
          // If the carrier was guessed, try other carriers with overlapping number lengths once
          const p = parcelRef.current;
          if (p.carrierGuessed) {
            const alts = alternativeCarriers(p.invoice, p.carrierId);
            if (alts.length > 0) setSearchingOthers(true);
            for (const alt of alts) {
              try {
                await fetchTracking(alt.id, p.invoice); // the result is cached, so the switched screen reuses it
                onCarrierFound(p, alt.id);
                openToast(`${alt.name}에서 찾았어요. 택배사를 바꿨어요`, { higherThanCTA: true });
                return;
              } catch {
                /* try the next carrier */
              }
            }
            setSearchingOthers(false);
          }
          update(p.id, { carrierGuessed: false, notFoundSince: p.notFoundSince ?? new Date().toISOString() });
        }
        if (hasData.current) openToast(error.message, { higherThanCTA: true });
        else setState({ kind: 'error', error });
        void haptic('error');
      } finally {
        setRefreshing(false);
      }
    },
    [parcel.carrierId, parcel.invoice, parcel.id, update, openToast, onCarrierFound],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  // If the first lookup takes over 4 seconds, say it is slow (so it does not look frozen)
  const [slow, setSlow] = useState(false);
  const loading = state.kind === 'loading';
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setSlow(true), 4000);
    return () => {
      clearTimeout(t);
      setSlow(false);
    };
  }, [loading]);

  const name = parcel.nickname ?? (state.kind === 'ok' ? state.data.itemName : undefined) ?? carrier?.name ?? '택배';

  async function handleCopy() {
    const ok = await copyText(parcel.invoice);
    openToast(ok ? '송장번호를 복사했어요' : '복사하지 못했어요', { higherThanCTA: true });
  }

  async function handleShare() {
    if (state.kind !== 'ok') return;
    const meta = STATUS_META[state.data.status];
    const latest = state.data.events[0];
    const msg = [
      `${name} · ${meta.label}`,
      latest ? `${formatEventTime(latest.time)} ${latest.location} - ${latest.description}` : '',
      `${carrier?.name ?? ''} ${parcel.invoice}`,
    ]
      .filter(Boolean)
      .join('\n');
    const ok = await shareText(msg);
    if (!ok && (await copyText(msg))) openToast('배송 정보를 복사했어요', { higherThanCTA: true });
  }

  function handleDelete() {
    const index = store.parcels.findIndex((p) => p.id === parcel.id);
    const snapshot = parcel;
    remove(parcel.id);
    onClose();
    openToast('목록에서 삭제했어요', {
      higherThanCTA: true,
      duration: 5000,
      button: { text: '되돌리기', onClick: () => restore(snapshot, index) },
    });
  }

  function handleRename() {
    update(parcel.id, { nickname: draftName.trim() || undefined });
    setRenameOpen(false);
    openToast('이름을 바꿨어요', { higherThanCTA: true });
  }

  if (state.kind === 'loading') {
    return (
      <div className="screen" aria-busy="true">
        <Top
          subtitleTop={
            <Top.SubtitleParagraph>
              {carrier?.name ?? '택배'} · {formatInvoice(parcel.invoice)}
            </Top.SubtitleParagraph>
          }
          title={
            <Top.TitleParagraph size={22}>
              {searchingOthers ? '다른 택배사에서도 찾아보고 있어요' : '배송 정보를 불러오고 있어요'}
            </Top.TitleParagraph>
          }
          subtitleBottom={
            searchingOthers ? (
              <Top.SubtitleParagraph>{carrier?.name ?? '추정한 택배사'}에는 아직 기록이 없어요</Top.SubtitleParagraph>
            ) : slow ? (
              <Top.SubtitleParagraph>택배사 응답이 조금 늦어지고 있어요. 잠시만 기다려주세요</Top.SubtitleParagraph>
            ) : undefined
          }
        />
        <div className="card detail-pad">
          <Skeleton height={64} />
        </div>
        <div className="card detail-pad">
          <Skeleton height={20} />
          <div style={{ height: 16 }} />
          <Skeleton height={20} />
          <div style={{ height: 16 }} />
          <Skeleton height={20} />
        </div>
      </div>
    );
  }

  if (state.kind === 'error') {
    return (
      <div className="screen detail-error">
        <Result
          figure={<span className="tf detail-error-emoji">{state.error.reason === 'not_found' ? '🔍' : '📡'}</span>}
          title={state.error.message}
          description={
            state.error.reason === 'not_found'
              ? `${carrier?.name ?? '택배사'}에서 배송 기록을 찾지 못했어요.\n송장번호와 택배사가 맞는지 확인해주세요.\n방금 보냈다면 몇 시간 뒤에 다시 확인해주세요.`
              : state.error.reason === 'network'
                ? '인터넷 연결을 확인하고 다시 시도해주세요.'
                : '택배사 쪽 응답이 늦거나 잠시 문제가 있어요.\n잠시 후 다시 시도해주세요.'
          }
          button={
            <Result.Button
              onClick={() => {
                setState({ kind: 'loading' });
                void load(false);
              }}
            >
              다시 조회하기
            </Result.Button>
          }
        />
        <div className="detail-footer">
          {state.error.reason === 'not_found' && (
            <TextButton size="small" variant="underline" onClick={onClose} css={{ color: adaptive.blue500, minHeight: 44 }}>
              돌아가기
            </TextButton>
          )}
          <TextButton size="small" variant="underline" onClick={handleDelete} css={{ color: adaptive.grey600, minHeight: 44 }}>
            목록에서 삭제
          </TextButton>
        </div>
      </div>
    );
  }

  const { data } = state;
  const meta = STATUS_META[data.status];
  const latest = data.events[0];

  return (
    <div className="screen">
      <section className="card detail-status">
      <Top
        upper={<span className="tf detail-emoji">{meta.emoji}</span>}
        subtitleTop={<Top.SubtitleParagraph>{name}</Top.SubtitleParagraph>}
        title={<Top.TitleParagraph size={22}>{meta.headline}</Top.TitleParagraph>}
        subtitleBottom={
          latest ? (
            <Top.SubtitleParagraph>
              {formatEventTime(latest.time)} · {latest.location}
            </Top.SubtitleParagraph>
          ) : undefined
        }
      />

      <ProgressStepper variant="compact" activeStepIndex={meta.step}>
        {STEPS.map((s) => (
          <ProgressStep key={s} title={s} />
        ))}
      </ProgressStepper>
      </section>

      <section className="card" aria-labelledby="info-title">
      <h2 className="card-title" id="info-title">
        배송 정보
      </h2>
      <dl className="info-list">
        <InfoRow label={carrier?.name ?? '택배사'} value={formatInvoice(parcel.invoice)} tabular>
          <Button size="small" variant="weak" onClick={handleCopy}>
            복사
          </Button>
        </InfoRow>
        {data.itemName && <InfoRow label="상품" value={data.itemName} />}
        {data.recipient && <InfoRow label="받는 분" value={data.recipient} />}
        {data.courierPhone ? (
          <InfoRow label="배송 기사님" value={data.courierPhone} tabular>
            <Button size="small" variant="weak" onClick={() => callPhone(data.courierPhone!)}>
              전화
            </Button>
          </InfoRow>
        ) : (
          carrier && (
            <InfoRow label="고객센터" value={carrier.tel} tabular>
              <Button size="small" variant="weak" onClick={() => callPhone(carrier.tel)}>
                전화
              </Button>
            </InfoRow>
          )
        )}
      </dl>
      </section>

      <section className="card" aria-labelledby="history-title">
      <h2 className="card-title" id="history-title">
        배송 기록
      </h2>
      <ol className="timeline">
        {data.events.map((ev, i) => (
          <li key={`${ev.time}-${i}`} className={i === 0 ? 'timeline-item is-latest' : 'timeline-item'}>
            <span className="timeline-dot" aria-hidden="true" />
            <div className="timeline-body">
              <Paragraph typography={i === 0 ? 't5' : 't6'} fontWeight={i === 0 ? 'bold' : 'regular'} color={i === 0 ? adaptive.grey900 : adaptive.grey700}>
                <Paragraph.Text>{ev.description}</Paragraph.Text>
              </Paragraph>
              <Paragraph typography="t7" color={adaptive.grey600}>
                <Paragraph.Text>
                  {formatEventTime(ev.time)} · {ev.location}
                </Paragraph.Text>
              </Paragraph>
            </div>
          </li>
        ))}
      </ol>
      </section>

      {/* Ad goes after the delivery history, at the end of the content (away from buttons) */}
      <AdBanner />

      <div className="detail-updated">
        <Paragraph typography="t7" color={adaptive.grey600} textAlign="center">
          <Paragraph.Text>{formatRelative(data.updatedAt)} 업데이트</Paragraph.Text>
        </Paragraph>
        <div style={{ height: 4 }} />
        <Paragraph typography="t7" color={adaptive.grey600} textAlign="center">
          <Paragraph.Text>택배사에서 받은 정보라 실제 배송 상황과 다를 수 있어요</Paragraph.Text>
        </Paragraph>
      </div>

      <div className="detail-footer">
        <TextButton
          size="small"
          variant="underline"
          css={{ color: adaptive.grey600, minHeight: 44 }}
          onClick={() => {
            setDraftName(parcel.nickname ?? '');
            setRenameOpen(true);
          }}
        >
          이름 바꾸기
        </TextButton>
        <TextButton size="small" variant="underline" onClick={handleDelete} css={{ color: adaptive.grey600, minHeight: 44 }}>
          목록에서 삭제
        </TextButton>
      </div>

      <FixedBottomCTA.Double
        leftButton={
          <CTAButton variant="weak" onClick={handleShare}>
            공유하기
          </CTAButton>
        }
        rightButton={
          <CTAButton loading={refreshing} onClick={() => load(true)}>
            새로고침
          </CTAButton>
        }
      />

      <BottomSheet
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        hasTextField
        header={<BottomSheet.Header>택배 이름 바꾸기</BottomSheet.Header>}
        cta={<BottomSheet.CTA onClick={handleRename}>저장하기</BottomSheet.CTA>}
      >
        <TextField
          variant="line"
          label="이름"
          labelOption="sustain"
          placeholder="예) 엄마 생신 선물"
          maxLength={20}
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
        />
      </BottomSheet>
    </div>
  );
}

/** One info row: a light label on the left, the value in bold on the right */
function InfoRow({
  label,
  value,
  tabular,
  children,
}: {
  label: string;
  value: string;
  /** Use tabular digits for numbers (tracking and phone numbers) */
  tabular?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="info-row">
      <dt className="info-label">{label}</dt>
      <dd className={tabular ? 'info-value is-tabular' : 'info-value'}>{value}</dd>
      {children && <div className="info-action">{children}</div>}
    </div>
  );
}
