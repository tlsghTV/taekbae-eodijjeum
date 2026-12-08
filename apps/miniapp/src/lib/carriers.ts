/**
 * App-side view of the carrier list: adds an emoji for the UI on top of
 * the SDK-independent logic in @taekbae-eodijjeum/tracker.
 */
import * as tracker from '@taekbae-eodijjeum/tracker';

export type Carrier = tracker.Carrier & { emoji: string };

const EMOJI: Record<string, string> = {
  'kr.cjlogistics': '📦',
  'kr.epost': '📮',
  'kr.hanjin': '🚛',
  'kr.lotte': '🚚',
  'kr.logen': '🛻',
  'kr.coupangls': '🚀',
  'kr.cupost': '🏪',
  'kr.cvsnet': '🏬',
};

export const CARRIERS: Carrier[] = tracker.KOREAN_CARRIERS.map((c) => ({ ...c, emoji: EMOJI[c.id] ?? '📦' }));

export function findCarrier(id: string): Carrier | undefined {
  return CARRIERS.find((c) => c.id === id);
}

export const normalizeInvoice = tracker.normalizeInvoice;
export const isValidInvoice = tracker.isValidInvoice;
export const formatInvoice = tracker.formatInvoice;

/** See tracker.guessCarrier: the result is only a suggestion the user can change. */
export function guessCarrier(invoice: string): Carrier | undefined {
  const c = tracker.guessCarrier(invoice);
  return c ? findCarrier(c.id) : undefined;
}

export function alternativeCarriers(invoice: string, excludeId: string): Carrier[] {
  return tracker.alternativeCarriers(invoice, excludeId).flatMap((c) => findCarrier(c.id) ?? []);
}

/** Hint shown under an automatically guessed carrier */
export const GUESSED_CARRIER_HELP = '송장번호로 추정한 택배사예요. 다르면 눌러서 직접 골라주세요';
