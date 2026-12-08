import { useEffect, useMemo, useState } from 'react';
import {
  BottomSheet,
  Button,
  List,
  ListRow,
  Paragraph,
  Switch,
  TextButton,
  TextField,
  Top,
  useToast,
} from '@toss/tds-mobile';
import { adaptive } from '@toss/tds-colors';
import { ParcelRow } from '../components/ParcelRow.tsx';
import {
  CARRIERS,
  findCarrier,
  formatInvoice,
  GUESSED_CARRIER_HELP,
  guessCarrier,
  isValidInvoice,
  normalizeInvoice,
} from '../lib/carriers.ts';
import { parcelId, type useParcels } from '../lib/parcels.ts';
import { haptic, readClipboard } from '../lib/native.ts';
import { findInvoices, type FoundInvoice } from '../lib/invoiceParser.ts';
import type { ClipboardWatch } from '../lib/clipboardWatch.ts';
import { AdBanner } from '../components/AdBanner.tsx';
import './SearchTab.css';

const NOT_FOUND_TOAST = '송장번호를 못 찾았어요. 송장번호만 복사해서 넣어주세요';

type Props = {
  store: ReturnType<typeof useParcels>;
  onOpen: (id: string) => void;
  /** Called when pasted text contains several tracking numbers */
  onFoundMany: (list: FoundInvoice[]) => void;
  prefill: string | null;
  onPrefillUsed: () => void;
  clipboard: ClipboardWatch;
  onEnableClipboard: () => void;
};

export function SearchTab({ store, onOpen, onFoundMany, prefill, onPrefillUsed, clipboard, onEnableClipboard }: Props) {
  const { openToast } = useToast();
  const [invoice, setInvoice] = useState(() => prefill ?? '');
  const [nickname, setNickname] = useState('');
  const [manualCarrierId, setManualCarrierId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const guessed = useMemo(() => guessCarrier(invoice), [invoice]);
  const carrierId = manualCarrierId ?? guessed?.id ?? null;
  const carrier = carrierId ? findCarrier(carrierId) : undefined;
  const valid = isValidInvoice(invoice);
  const canSubmit = valid && carrier !== undefined;

  const invoiceHelp = invoice && !valid ? '송장번호는 9~15자리 숫자예요' : undefined;
  const carrierHelp =
    manualCarrierId || !valid
      ? undefined
      : guessed
        ? GUESSED_CARRIER_HELP
        : '택배사를 알아내지 못했어요. 눌러서 직접 골라주세요';
  const recent = store.parcels.slice(0, 3);

  // Prefill a number handed over from "pick a carrier" on Home
  // (used as the initial value when the tab opens, then cleared)
  useEffect(() => {
    if (prefill) onPrefillUsed();
  }, [prefill, onPrefillUsed]);

  /** For text such as a whole SMS, extract the number and carrier */
  function applyText(text: string): 'one' | 'many' | 'none' {
    const list = findInvoices(text);
    if (list.length === 0) return 'none';
    if (list.length > 1) {
      onFoundMany(list);
      return 'many';
    }
    const [f] = list;
    setInvoice(f.invoice);
    setManualCarrierId(f.carrierFromText && f.carrier ? f.carrier.id : null);
    return 'one';
  }

  async function handlePaste() {
    const text = await readClipboard({ askPermission: true });
    const result = text ? applyText(text) : 'none';
    if (result === 'none') {
      openToast(text ? NOT_FOUND_TOAST : '복사된 글이 없어요');
      return;
    }
    void haptic('tickWeak');
    if (result === 'one' && text && /[^\d\s-]/.test(text.trim())) openToast('복사한 글에서 송장번호를 찾았어요');
  }

  function handleSubmit() {
    if (!canSubmit || !carrier) return;
    const id = parcelId(carrier.id, invoice);
    // If the same number was saved under another carrier, merge them and tell the user
    const replaced = store.parcels.some((p) => p.invoice === invoice && p.id !== id);
    store.upsert({
      id,
      carrierId: carrier.id,
      invoice,
      nickname: nickname.trim() || undefined,
      carrierGuessed: !manualCarrierId,
    });
    if (replaced) openToast(`이미 있던 택배라 택배사만 바꿨어요 · ${carrier.name}`);
    void haptic('tap');
    setInvoice('');
    setNickname('');
    setManualCarrierId(null);
    onOpen(id);
  }

  return (
    <div className="screen with-tabbar">
      <Top
        title={
          <Top.TitleParagraph size={22}>
            조회할 택배의
            <br />
            송장번호를 알려주세요
          </Top.TitleParagraph>
        }
        subtitleBottom={<Top.SubtitleParagraph>배송 문자를 통째로 붙여넣어도 알아서 찾아요</Top.SubtitleParagraph>}
      />

      <section className="card search-form" aria-label="송장번호 입력">
      <TextField
        variant="line"
        label="송장번호"
        labelOption="sustain"
        inputMode="numeric"
        autoComplete="off"
        placeholder="숫자만 입력해주세요"
        value={formatInvoice(invoice)}
        onChange={(e) => {
          const value = e.target.value;
          // A whole SMS was pasted into the input
          if (/[^\d\s-]/.test(value) && value.length > 15) {
            if (applyText(value) !== 'none') return;
            // If nothing was found, do not guess a random number; ask for the tracking number only
            openToast(NOT_FOUND_TOAST);
            return;
          }
          setInvoice(normalizeInvoice(value).slice(0, 15));
          setManualCarrierId(null);
        }}
        help={invoiceHelp}
        right={
          <TextButton size="small" variant="clear" onClick={handlePaste} css={{ whiteSpace: 'nowrap', color: adaptive.blue500 }}>
            붙여넣기
          </TextButton>
        }
      />

      <TextField.Button
        variant="line"
        label="택배사"
        labelOption="sustain"
        placeholder="택배사를 선택해주세요"
        value={carrier?.name}
        help={carrierHelp}
        onClick={() => setSheetOpen(true)}
      />

      <TextField
        variant="line"
        label="별명 (선택)"
        labelOption="sustain"
        placeholder="예) 엄마 생신 선물"
        maxLength={20}
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
      />

      <div style={{ padding: '24px var(--gutter) 12px' }}>
        <Button size="xlarge" display="block" disabled={!canSubmit} onClick={handleSubmit}>
          조회하기
        </Button>
      </div>

      </section>

      <div className="search-tip">
        <span className="tf search-tip-emoji" aria-hidden="true">
          💬
        </span>
        <div>
          <Paragraph typography="t6" fontWeight="bold" color={adaptive.grey800}>
            <Paragraph.Text>배송 문자 전체를 복사해도 돼요</Paragraph.Text>
          </Paragraph>
          <Paragraph typography="t7" color={adaptive.grey700} className="search-tip-desc">
            <Paragraph.Text>
              송장번호와 택배사를 알아서 골라내요. 혹시 못 찾으면 송장번호 숫자만 복사하거나 직접 입력해주세요
            </Paragraph.Text>
          </Paragraph>
        </div>
      </div>

      {clipboard.settingsLoaded && (
        <section className="card">
          <ListRow
            verticalPadding="large"
            horizontalPadding="small"
            left={
              <ListRow.AssetText shape="squircle" size="small" backgroundColor={adaptive.grey100}>
                <span className="tf" style={{ fontSize: 22, lineHeight: 1 }}>
                  📋
                </span>
              </ListRow.AssetText>
            }
            contents={
              <ListRow.Texts
                type="2RowTypeA"
                top="복사한 송장번호 자동으로 찾기"
                bottom={
                  clipboard.autoEnabled
                    ? '앱을 열 때 알려드려요. 안 뜨면 미니앱을 닫았다가 다시 열어주세요'
                    : '켜두면 복사 후 앱만 열면 돼요'
                }
              />
            }
            right={
              <Switch
                checked={clipboard.autoEnabled}
                aria-label="복사한 송장번호 자동으로 찾기"
                onChange={() => (clipboard.autoEnabled ? clipboard.disable() : onEnableClipboard())}
              />
            }
          />
        </section>
      )}

      {/* Ad above recent lookups, separated from the search button by the auto-detect row and a divider */}
      <AdBanner />

      {recent.length > 0 && (
        <section className="card" aria-labelledby="recent-title">
          <h2 className="card-title" id="recent-title">
            최근 조회
          </h2>
          <List>
            {recent.map((p) => (
              <ParcelRow key={p.id} parcel={p} onOpen={onOpen} />
            ))}
          </List>
        </section>
      )}

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        header={<BottomSheet.Header>택배사 선택</BottomSheet.Header>}
      >
        <BottomSheet.Select
          options={CARRIERS.map((c) => ({ name: c.name, value: c.id }))}
          value={carrierId ?? undefined}
          onChange={(e) => {
            setManualCarrierId(e.target.value);
            setSheetOpen(false);
            void haptic('tickWeak');
          }}
        />
      </BottomSheet>
    </div>
  );
}
