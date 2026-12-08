import { Badge, ListRow } from '@toss/tds-mobile';
import { adaptive } from '@toss/tds-colors';
import { findCarrier } from '../lib/carriers.ts';
import { noRecordInfo, parcelName, type SavedParcel } from '../lib/parcels.ts';
import { STATUS_META } from '../lib/tracking.ts';

export function ParcelRow({ parcel, onOpen }: { parcel: SavedParcel; onOpen: (id: string) => void }) {
  const carrier = findCarrier(parcel.carrierId);
  const meta = parcel.lastStatus ? STATUS_META[parcel.lastStatus] : undefined;
  const sub = parcel.lastEvent ?? noRecordInfo(parcel)?.title ?? carrier?.name ?? '';

  return (
    <ListRow
      onClick={() => onOpen(parcel.id)}
      withArrow
      verticalPadding="large"
      horizontalPadding="small"
      withTouchEffect
      left={
        <ListRow.AssetText shape="squircle" size="small" backgroundColor={adaptive.grey100}>
          <span className="tf" style={{ fontSize: 22, lineHeight: 1 }}>
            {meta?.emoji ?? '📦'}
          </span>
        </ListRow.AssetText>
      }
      contents={<ListRow.Texts type="2RowTypeA" top={parcelName(parcel, carrier?.name)} bottom={sub} />}
      right={
        meta ? (
          <Badge size="small" variant="weak" color={meta.badge}>
            {meta.label}
          </Badge>
        ) : undefined
      }
    />
  );
}
