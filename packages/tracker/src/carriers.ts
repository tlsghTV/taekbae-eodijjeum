export type Carrier = {
  /** Carrier ID in the tracker.delivery format (e.g. "kr.cjlogistics"). Other providers can map from it. */
  id: string;
  /** Korean display name */
  name: string;
  /** Customer service phone number */
  tel: string;
};

/** Major Korean parcel carriers. */
export const KOREAN_CARRIERS: readonly Carrier[] = [
  { id: 'kr.cjlogistics', name: 'CJ대한통운', tel: '1588-1255' },
  { id: 'kr.epost', name: '우체국택배', tel: '1588-1300' },
  { id: 'kr.hanjin', name: '한진택배', tel: '1588-0011' },
  { id: 'kr.lotte', name: '롯데택배', tel: '1588-2121' },
  { id: 'kr.logen', name: '로젠택배', tel: '1588-9988' },
  { id: 'kr.coupangls', name: '쿠팡로지스틱스', tel: '1577-7011' },
  { id: 'kr.cupost', name: 'CU 편의점택배', tel: '1577-1287' },
  { id: 'kr.cvsnet', name: 'GS25 편의점택배', tel: '1577-1287' },
];

export function findCarrier(id: string): Carrier | undefined {
  return KOREAN_CARRIERS.find((c) => c.id === id);
}

/** Keeps digits only, so pasted numbers with hyphens or spaces still work. */
export function normalizeInvoice(raw: string): string {
  return raw.replace(/[^0-9]/g, '');
}

/** Korean tracking numbers are 9 to 15 digits long. */
export function isValidInvoice(invoice: string): boolean {
  return invoice.length >= 9 && invoice.length <= 15;
}

/**
 * Guesses the carrier from the number's length and first digit.
 *
 * Carriers do not publish their numbering rules, and 12-digit numbers overlap between
 * CJ, Lotte, Hanjin, Coupang and convenience-store services. Treat the result as a first
 * suggestion only, and always let the user change it.
 */
export function guessCarrier(invoice: string): Carrier | undefined {
  const n = normalizeInvoice(invoice);
  // Among the listed carriers, only Korea Post uses 13 digits (a prefix rule would reject valid numbers)
  if (n.length === 13) return findCarrier('kr.epost');
  // Only Logen uses 11 digits
  if (n.length === 11) return findCarrier('kr.logen');
  if (n.length === 12) {
    if (/^[56]/.test(n)) return findCarrier('kr.cjlogistics');
    if (/^[234]/.test(n)) return findCarrier('kr.lotte');
    if (/^[178]/.test(n)) return findCarrier('kr.hanjin');
    return findCarrier('kr.cjlogistics'); // the most common carrier
  }
  if (n.length === 10) return findCarrier('kr.hanjin');
  return undefined;
}

/**
 * Carriers worth retrying when a guessed carrier has no record (up to 3, only for overlapping lengths).
 * Each retry is another API call, so lengths that map to a single carrier are not retried.
 */
export function alternativeCarriers(invoice: string, excludeId: string): Carrier[] {
  const n = normalizeInvoice(invoice);
  const ids =
    n.length === 12
      ? ['kr.cjlogistics', 'kr.lotte', 'kr.hanjin', 'kr.coupangls']
      : n.length === 10
        ? ['kr.hanjin', 'kr.cjlogistics']
        : [];
  return ids
    .filter((id) => id !== excludeId)
    .slice(0, 3)
    .flatMap((id) => findCarrier(id) ?? []);
}

/** Groups digits by four for readability: "1234 5678 9012". */
export function formatInvoice(invoice: string): string {
  return invoice.replace(/(\d{4})(?=\d)/g, '$1 ');
}
