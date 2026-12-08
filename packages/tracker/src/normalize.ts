import { DELIVERY_STATUSES, type DeliveryStatus, type TrackingResult } from './types.ts';

export function isDeliveryStatus(value: unknown): value is DeliveryStatus {
  return typeof value === 'string' && (DELIVERY_STATUSES as readonly string[]).includes(value);
}

/**
 * Coerces an untrusted JSON body into a {@link TrackingResult}.
 * Unknown statuses fall back to 'accepted' so a UI never breaks on new values.
 * Extra fields on the body are kept as-is.
 */
export function normalizeResult(body: unknown, carrierId: string, invoice: string): TrackingResult {
  const b = (body ?? {}) as Partial<TrackingResult>;
  const known = (s: unknown): DeliveryStatus => (isDeliveryStatus(s) ? s : 'accepted');
  const events = (Array.isArray(b.events) ? b.events : [])
    .filter((e) => e && typeof e.time === 'string')
    .map((e) => ({
      time: e.time,
      location: typeof e.location === 'string' ? e.location : '',
      description: typeof e.description === 'string' ? e.description : '',
      status: known(e.status),
    }));
  return {
    ...b,
    carrierId,
    invoice,
    status: known(b.status),
    events,
    updatedAt: typeof b.updatedAt === 'string' ? b.updatedAt : new Date().toISOString(),
  };
}

/**
 * Masks a personal name, keeping the first and last character.
 * "홍길동" → "홍*동", "남궁민수" → "남**수", "김진" → "김*". Already-masked names are returned unchanged.
 */
export function maskName(raw?: string | null): string | undefined {
  const name = (raw ?? '').trim();
  if (!name) return undefined;
  if (name.includes('*')) return name;
  const chars = Array.from(name);
  if (chars.length === 1) return '*';
  if (chars.length === 2) return `${chars[0]}*`;
  return `${chars[0]}${'*'.repeat(chars.length - 2)}${chars[chars.length - 1]}`;
}
