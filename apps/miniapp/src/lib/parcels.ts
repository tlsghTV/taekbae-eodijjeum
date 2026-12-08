import { useCallback, useEffect, useState } from 'react';
import { storageGet, storageSet } from './native.ts';
import type { DeliveryStatus } from './tracking.ts';

/** A saved parcel (stored on the device only) */
export type SavedParcel = {
  id: string; // `${carrierId}:${invoice}`
  carrierId: string;
  invoice: string;
  nickname?: string;
  lastStatus?: DeliveryStatus;
  lastEvent?: string;
  updatedAt?: string;
  createdAt: string;
  /** First time a lookup returned no record; cleared once records appear */
  notFoundSince?: string;
  /** Whether the carrier was guessed from the number rather than chosen by the user */
  carrierGuessed?: boolean;
};

/** After this long without records, ask the user to double-check the number */
const NO_RECORD_WARN_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * Notice for a parcel with no records yet (title + detail). undefined if it has records or was not checked yet.
 */
export function noRecordInfo(parcel: SavedParcel, now = Date.now()): { title: string; detail: string } | undefined {
  if (parcel.lastStatus || !parcel.notFoundSince) return undefined;
  const since = Date.parse(parcel.notFoundSince);
  if (Number.isFinite(since) && now - since >= NO_RECORD_WARN_MS) {
    return { title: '며칠째 배송 기록이 없어요', detail: '송장번호와 택배사가 맞는지 확인해주세요' };
  }
  return { title: '아직 배송 기록이 없어요', detail: '앱을 열 때 다시 확인할게요' };
}

const KEY = 'parcels.v1';

const STATUSES = new Set(['accepted', 'in_transit', 'out_for_delivery', 'delivered', 'exception']);

function sanitize(raw: unknown): SavedParcel[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x): SavedParcel[] => {
    if (!x || typeof x !== 'object') return [];
    const p = x as Partial<SavedParcel>;
    if (typeof p.carrierId !== 'string' || typeof p.invoice !== 'string') return [];
    return [
      {
        ...p,
        id: parcelId(p.carrierId, p.invoice),
        carrierId: p.carrierId,
        invoice: p.invoice,
        lastStatus: p.lastStatus && STATUSES.has(p.lastStatus) ? p.lastStatus : undefined,
        notFoundSince: typeof p.notFoundSince === 'string' ? p.notFoundSince : undefined,
        carrierGuessed: p.carrierGuessed === true,
        createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
      },
    ];
  });
}

export function parcelId(carrierId: string, invoice: string) {
  return `${carrierId}:${invoice}`;
}

export function useParcels() {
  const [parcels, setParcels] = useState<SavedParcel[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    storageGet<unknown>(KEY, []).then((list) => {
      // Keep only well-formed entries so corrupted storage never crashes the app
      setParcels(sanitize(list));
      setLoaded(true);
    });
  }, []);

  const commit = useCallback((updater: (prev: SavedParcel[]) => SavedParcel[]) => {
    setParcels((prev) => {
      const next = updater(prev);
      void storageSet(KEY, next);
      return next;
    });
  }, []);

  /**
   * Adds a parcel, or moves it to the top if it already exists.
   * If the same number is saved under another carrier (a wrong pick), the two are merged:
   * the nickname is kept and the old carrier's status is dropped.
   */
  const upsert = useCallback(
    (p: Omit<SavedParcel, 'createdAt'> & { createdAt?: string }) =>
      commit((prev) => {
        const existing = prev.find((x) => x.id === p.id);
        const sibling = prev.find((x) => x.invoice === p.invoice && x.id !== p.id);
        const merged: SavedParcel = {
          ...existing,
          ...p,
          nickname: p.nickname ?? existing?.nickname ?? sibling?.nickname,
          createdAt: existing?.createdAt ?? sibling?.createdAt ?? p.createdAt ?? new Date().toISOString(),
        };
        return [merged, ...prev.filter((x) => x.invoice !== p.invoice)];
      }),
    [commit],
  );

  const update = useCallback(
    (id: string, patch: Partial<SavedParcel>) =>
      commit((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x))),
    [commit],
  );

  const remove = useCallback((id: string) => commit((prev) => prev.filter((x) => x.id !== id)), [commit]);

  /** Undo an accidental delete */
  const restore = useCallback(
    (parcel: SavedParcel, index: number) =>
      commit((prev) => {
        const next = prev.filter((x) => x.id !== parcel.id);
        next.splice(Math.min(index, next.length), 0, parcel);
        return next;
      }),
    [commit],
  );

  return { parcels, loaded, upsert, update, remove, restore };
}

/** Display name: the nickname, or carrier name + last 4 digits */
export function parcelName(parcel: SavedParcel, carrierName?: string) {
  return parcel.nickname ?? `${carrierName ?? ''} ${parcel.invoice.slice(-4)}`.trim();
}
