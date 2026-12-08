import { List, Paragraph, Top } from '@toss/tds-mobile';
import { adaptive } from '@toss/tds-colors';
import { ParcelRow } from '../components/ParcelRow.tsx';
import type { SavedParcel } from '../lib/parcels.ts';
import { AdBanner } from '../components/AdBanner.tsx';

type Props = {
  parcels: SavedParcel[];
  loaded: boolean;
  onOpen: (id: string) => void;
};

/** History is stored on this device only, not on a server */
function StorageNotice() {
  return (
    <div className="canvas-note" style={{ paddingBottom: 24 }}>
      <Paragraph typography="t7" color={adaptive.grey600} textAlign="center">
        <Paragraph.Text>
          기록은 이 기기에만 저장돼요. 토스 앱을 삭제하거나 휴대폰을 바꾸면 기록이 사라질 수 있어요
        </Paragraph.Text>
      </Paragraph>
    </div>
  );
}

export function HistoryTab({ parcels, loaded, onOpen }: Props) {
  const delivered = parcels.filter((p) => p.lastStatus === 'delivered');

  return (
    <div className="screen with-tabbar">
      <Top
        title={<Top.TitleParagraph size={22}>도착한 택배</Top.TitleParagraph>}
        subtitleBottom={
          delivered.length > 0 ? <Top.SubtitleParagraph>지금까지 {delivered.length}개를 받았어요</Top.SubtitleParagraph> : undefined
        }
      />
      {loaded && delivered.length === 0 ? (
        <section className="card" style={{ padding: '48px var(--gutter) 40px', textAlign: 'center', wordBreak: 'keep-all' }}>
          <span className="tf" style={{ fontSize: 56, lineHeight: 1 }} aria-hidden="true">
            🗂️
          </span>
          <div style={{ height: 16 }} />
          <Paragraph typography="t6" color={adaptive.grey600} textAlign="center">
            <Paragraph.Text>배송이 끝난 택배가 여기에 모여요</Paragraph.Text>
          </Paragraph>
        </section>
      ) : (
        <>
          <section className="card">
            <List>
              {delivered.map((p) => (
                <ParcelRow key={p.id} parcel={p} onOpen={onOpen} />
              ))}
            </List>
          </section>
          {/* Ad only when there is history, at the end of the list */}
          <AdBanner />
        </>
      )}
      {loaded && <StorageNotice />}
    </div>
  );
}
