/**
 * Tracking data layer for the app.
 *
 * - If VITE_TRACKING_API_URL is set, lookups go to that relay server, which holds the API key.
 *   The key is never bundled into the app. See docs/en/02-api-keys-on-the-server.md.
 * - If it is empty, the app runs in demo mode with fake data (./demoProvider.ts).
 *
 * The SDK-independent parts live in @taekbae-eodijjeum/tracker. This file adds the UI text
 * (Korean labels, emoji) and maps errors to user-facing messages.
 */
import * as tracker from '@taekbae-eodijjeum/tracker';
import type { DeliveryStatus, TrackingResult } from '@taekbae-eodijjeum/tracker';
import { demoProvider } from './demoProvider.ts';

export type { DeliveryStatus, TrackingEvent, TrackingResult } from '@taekbae-eodijjeum/tracker';

/** Error shown in the UI. `message` is user-facing Korean text. */
export class TrackingError extends Error {
  reason: 'not_found' | 'network' | 'server';
  constructor(reason: 'not_found' | 'network' | 'server', message: string) {
    super(message);
    this.reason = reason;
  }
}

export const STATUS_META: Record<
  DeliveryStatus,
  { label: string; emoji: string; headline: string; step: number; badge: 'blue' | 'teal' | 'green' | 'red' | 'elephant' }
> = {
  accepted: { label: '상품 인수', emoji: '📦', headline: '택배사가 상품을 받았어요', step: 0, badge: 'elephant' },
  in_transit: { label: '이동 중', emoji: '🚚', headline: '택배가 이동하고 있어요', step: 1, badge: 'blue' },
  out_for_delivery: { label: '배송 출발', emoji: '🛵', headline: '오늘 도착할 예정이에요', step: 2, badge: 'teal' },
  delivered: { label: '배송 완료', emoji: '🎁', headline: '택배가 도착했어요', step: 3, badge: 'green' },
  exception: { label: '확인 필요', emoji: '⚠️', headline: '배송에 확인이 필요해요', step: 1, badge: 'red' },
};

const API_URL = import.meta.env.VITE_TRACKING_API_URL as string | undefined;

export const isDemoMode = !API_URL;

/**
 * Refresh cooldown: each parcel is re-checked at most once per this period, to save API calls.
 * Pick a value that fits your API plan.
 */
export const REFRESH_COOLDOWN_MS = 30 * 60 * 1000;

const client = tracker.createTrackingClient({
  provider: API_URL ? tracker.createHttpRelayProvider({ url: API_URL, timeoutMs: 15_000 }) : demoProvider,
  cacheTtlMs: REFRESH_COOLDOWN_MS,
});

/** Time (ms) until a parcel last checked at `updatedAt` can be checked again. 0 means now. */
export function cooldownLeft(updatedAt?: string): number {
  return tracker.msUntilRefresh(updatedAt, REFRESH_COOLDOWN_MS);
}

/** Remaining time in minutes (rounded up), e.g. "12분" (12 minutes) */
export function formatCooldown(ms: number): string {
  return `${Math.max(1, Math.ceil(ms / 60_000))}분`;
}

export async function fetchTracking(carrierId: string, invoice: string): Promise<TrackingResult> {
  try {
    return await client.track(carrierId, invoice);
  } catch (e) {
    throw toUiError(e);
  }
}

function toUiError(e: unknown): TrackingError {
  const reason = e instanceof tracker.TrackingError ? e.reason : 'server';
  switch (reason) {
    case 'not_found':
      return new TrackingError('not_found', '송장번호를 찾을 수 없어요');
    case 'network':
      return new TrackingError('network', '인터넷 연결을 확인해 주세요');
    case 'timeout':
      return new TrackingError('server', '택배사 응답이 늦어지고 있어요');
    default:
      return new TrackingError('server', '잠시 후 다시 시도해 주세요');
  }
}

/* ---------------- Display helpers ---------------- */

export function formatEventTime(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const hm = d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === today.toDateString()) return `오늘 ${hm}`;
  if (d.toDateString() === yesterday.toDateString()) return `어제 ${hm}`;
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${hm}`;
}

export function formatRelative(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return '방금';
  if (min < 60) return `${min}분 전`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}시간 전`;
  return `${Math.floor(hr / 24)}일 전`;
}
