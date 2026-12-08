import { BottomSheet, Button, CTAButton, List, ListRow, Paragraph, TextButton } from '@toss/tds-mobile';
import { adaptive } from '@toss/tds-colors';
import { formatInvoice } from '../lib/carriers.ts';
import { isIOS } from '../lib/native.ts';
import type { FoundInvoice } from '../lib/invoiceParser.ts';
import guideImage from '../assets/clipboard-guide.svg';
import './ClipboardFeature.css';

/* ---------------- Intro card (before the feature is on) ---------------- */

export function ClipboardGuideCard({ onEnable, onDismiss }: { onEnable: () => void; onDismiss: () => void }) {
  return (
    <section className="cb-guide" aria-labelledby="cb-guide-title">
      <div className="cb-guide-text">
        <Paragraph typography="t4" fontWeight="bold" color={adaptive.grey900} id="cb-guide-title">
          <Paragraph.Text>복사만 하면 송장번호를 찾아드려요</Paragraph.Text>
        </Paragraph>
        <Paragraph typography="t6" color={adaptive.grey700}>
          <Paragraph.Text>
            배송 문자를 통째로 복사하고 앱을 열어보세요. 송장번호와 택배사를 알아서 골라요. 못 찾을 땐 송장번호만
            복사하면 돼요.
          </Paragraph.Text>
        </Paragraph>
      </div>
      <img
        className="cb-guide-image"
        src={guideImage}
        width={335}
        height={200}
        alt="예시: 배송 문자에서 송장번호를 복사하고 앱을 열면, 앱이 송장번호를 찾아 바로 조회하기 버튼을 보여줘요"
      />
      <div className="cb-guide-actions">
        <Button size="large" display="block" onClick={onEnable}>
          자동 찾기 켜기
        </Button>
        <TextButton size="medium" variant="clear" onClick={onDismiss} css={{ color: adaptive.grey600, minHeight: 44 }}>
          다음에 할게요
        </TextButton>
      </div>
      <Paragraph typography="t7" color={adaptive.grey600} className="cb-guide-note">
        <Paragraph.Text>
          {isIOS() && "아이폰은 '붙여넣기 허용' 창이 뜰 수 있어요. 허용을 누르면 바로 찾아드려요. "}
          안 뜨면 미니앱을 닫았다가 다시 열어주세요. 클립보드 내용은 휴대폰 안에서만 확인하고 어디에도 보내지 않아요.
          조회 탭에서 언제든 끌 수 있어요
        </Paragraph.Text>
      </Paragraph>
    </section>
  );
}

/* ---------------- Bottom sheet when numbers are found ---------------- */

type SheetProps = {
  found: FoundInvoice[] | null;
  onClose: () => void;
  /** Saves and looks up numbers whose carrier is known */
  onRegister: (list: FoundInvoice[]) => void;
  /** Carrier unknown: let the user pick it on the Search tab */
  onPickCarrier: (invoice: string) => void;
};

export function FoundInvoiceSheet({ found, onClose, onRegister, onPickCarrier }: SheetProps) {
  const list = found ?? [];
  const ready = list.filter((f) => f.carrier);
  const single = list.length === 1 ? list[0] : undefined;

  let title = '복사한 송장번호를 찾았어요';
  let description: string;
  let primary: React.ReactNode;

  if (single && !single.carrier) {
    description = `${formatInvoice(single.invoice)}\n택배사만 골라주시면 바로 조회할게요`;
    primary = <CTAButton onClick={() => onPickCarrier(single.invoice)}>택배사 고르기</CTAButton>;
  } else if (single) {
    description = `${single.carrier!.name} · ${formatInvoice(single.invoice)}`;
    primary = <CTAButton onClick={() => onRegister([single])}>바로 조회하기</CTAButton>;
  } else {
    title = `송장번호 ${list.length}개를 찾았어요`;
    description =
      ready.length === list.length ? '한 번에 등록하고 배송 상황을 확인할게요' : '택배사를 알 수 없는 번호는 빼고 등록할게요';
    primary = (
      <CTAButton disabled={ready.length === 0} onClick={() => onRegister(ready)}>
        {ready.length}개 모두 등록하기
      </CTAButton>
    );
  }

  return (
    <BottomSheet
      open={found !== null && list.length > 0}
      onClose={onClose}
      header={<BottomSheet.Header>{title}</BottomSheet.Header>}
      headerDescription={<BottomSheet.HeaderDescription>{description}</BottomSheet.HeaderDescription>}
      cta={
        <BottomSheet.DoubleCTA
          leftButton={
            <CTAButton variant="weak" color="dark" onClick={onClose}>
              괜찮아요
            </CTAButton>
          }
          rightButton={primary}
        />
      }
    >
      {list.length > 1 ? (
        <List>
          {list.map((f) => (
            <ListRow
              key={f.invoice}
              left={
                <ListRow.AssetText shape="squircle" size="small" backgroundColor={adaptive.grey100}>
                  <span className="tf" style={{ fontSize: 22, lineHeight: 1 }}>
                    {f.carrier?.emoji ?? '❔'}
                  </span>
                </ListRow.AssetText>
              }
              contents={
                <ListRow.Texts
                  type="2RowTypeA"
                  top={formatInvoice(f.invoice)}
                  bottom={f.carrier ? `${f.carrier.name}${f.carrierFromText ? '' : ' (추정)'}` : '택배사를 알 수 없어요'}
                />
              }
            />
          ))}
        </List>
      ) : (
        <div style={{ height: 8 }} />
      )}
    </BottomSheet>
  );
}

/* ---------------- Feature tips (empty state) ---------------- */

const TIPS = [
  {
    emoji: '📋',
    title: '복사만 하면 자동으로 찾아요',
    desc: '송장번호를 복사하고 앱을 열면 바로 조회할 수 있어요. 안 뜨면 미니앱을 닫았다가 다시 열어주세요',
  },
  {
    emoji: '💬',
    title: '문자를 통째로 붙여넣어도 돼요',
    desc: '택배사와 송장번호를 알아서 골라내요. 여러 개도 한 번에요. 못 찾으면 송장번호만 넣어주세요',
  },
  {
    emoji: '⌨️',
    title: '예전에 복사한 번호도 쓸 수 있어요',
    desc: '조회 탭 입력칸을 누르고 키보드의 클립보드에서 골라 붙여넣으세요',
  },
  { emoji: '🔄', title: '열 때마다 최신 상태로', desc: '오고 있는 택배를 앱을 열 때 자동으로 다시 확인해요' },
  { emoji: '🗂️', title: '받은 택배는 기록에 정리', desc: '도착한 택배는 기록 탭으로 옮겨서 홈이 깔끔해요' },
];

export function FeatureTips({ limit }: { limit?: number } = {}) {
  return (
    <List>
      {TIPS.slice(0, limit).map((t) => (
        <ListRow
          key={t.title}
          verticalPadding="large"
          horizontalPadding="small"
          left={
            <ListRow.AssetText shape="squircle" size="small" backgroundColor={adaptive.grey100}>
              <span className="tf" style={{ fontSize: 22, lineHeight: 1 }}>
                {t.emoji}
              </span>
            </ListRow.AssetText>
          }
          contents={<ListRow.Texts type="2RowTypeA" top={t.title} bottom={t.desc} />}
        />
      ))}
    </List>
  );
}
