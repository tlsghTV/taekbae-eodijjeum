/**
 * Finds tracking numbers (and carriers) in pasted text: either a bare number or a whole
 * Korean shipping notification SMS. Phone numbers, order numbers, prices and dates are filtered out
 * on a best-effort basis.
 */
import { findCarrier, guessCarrier, isValidInvoice, type Carrier } from './carriers.ts';

export type FoundInvoice = {
  invoice: string;
  carrier?: Carrier;
  /** true if the carrier name appeared in the text; false if it was guessed from the number */
  carrierFromText: boolean;
};

/** Carrier names as they appear in Korean SMS → carrier ID */
const CARRIER_KEYWORDS: [RegExp, string][] = [
  [/CJ\s*대한통운|대한통운|CJ\s*택배|CJ\s*Logistics/i, 'kr.cjlogistics'],
  [/우체국/, 'kr.epost'],
  [/한진/, 'kr.hanjin'],
  [/롯데/, 'kr.lotte'],
  [/로젠/, 'kr.logen'],
  [/쿠팡|로켓배송/, 'kr.coupangls'],
  [/CU\s*편의점|CU\s*택배|CUpost/i, 'kr.cupost'],
  [/GS\s*25|GS\s*편의점|반값택배/i, 'kr.cvsnet'],
];

/** Labels that precede a tracking number ("송장번호" = tracking number, "운송장" = waybill) */
const INVOICE_LABEL = /(송장|운송장|등기|invoice|tracking)\s*(번호)?\s*[:：]?\s*$/i;
/** Labels that precede other numbers (order, payment, account, phone, price, ...) */
const NON_INVOICE_LABEL =
  /(주문|결제|승인|계좌|카드|고객|회원|사업자|전화|연락처|문의|tel|금액|상품|품번|모델|쿠폰|예약|포인트|order|product)\s*(번호|코드|no\.?)?\s*[:：]?\s*$/i;

/** Picks the carrier name that appears last (closest to the number). */
function detectCarrier(text: string): Carrier | undefined {
  let best: { at: number; id: string } | undefined;
  for (const [re, id] of CARRIER_KEYWORDS) {
    const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
    for (const m of text.matchAll(g)) {
      if (!best || m.index > best.at) best = { at: m.index, id };
    }
  }
  return best ? findCarrier(best.id) : undefined;
}

/** Returns every tracking-number candidate in order of appearance, without duplicates. */
export function findInvoices(text: string): FoundInvoice[] {
  if (!text) return [];
  const src = text.slice(0, 4000);
  // Hyphens, underscores, dots, slashes and spaces between digits are allowed (e.g. 5612-3456-7890)
  const re = /\d[\d\-_./ ]{7,22}\d/g;
  const seen = new Set<string>();
  const labeled: FoundInvoice[] = [];
  const plain: FoundInvoice[] = [];

  for (let m = re.exec(src); m; m = re.exec(src)) {
    const raw = m[0];
    const digits = raw.replace(/\D/g, '');
    if (!isValidInvoice(digits) || seen.has(digits)) continue;

    const before = src.slice(Math.max(0, m.index - 14), m.index);
    const r = raw.trim();
    // Skip Korean phone numbers (010-1234-5678, 02.123.4567, 1588_1255)
    if (/^0\d{1,2}[-_./ ]?\d{3,4}[-_./ ]?\d{4}$/.test(r) || /^1[5-9]\d{2}[-_./ ]?\d{4}$/.test(r)) continue;
    // Skip prices (1.234.567 or a number followed by "원", the Korean won)
    if (/^\d{1,3}(\.\d{3})+$/.test(r) || /^\s*원/.test(src.slice(m.index + raw.length))) continue;
    // Skip dates written with slashes (2026/12/05)
    if (/^\d{2,4}\/\d{1,2}\/\d{1,2}/.test(r)) continue;
    if (/^01[016789]/.test(digits) && digits.length <= 11) continue;
    if (NON_INVOICE_LABEL.test(before)) continue;
    // Skip compact dates and times (20261202, 202612021530) unless explicitly labeled
    if (/^20\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/.test(digits) && digits.length <= 14 && !INVOICE_LABEL.test(before)) continue;

    seen.add(digits);
    // Prefer a carrier name right before the number, then anywhere in the text, then a guess
    const near = detectCarrier(src.slice(Math.max(0, m.index - 40), m.index));
    const whole = near ?? detectCarrier(src);
    const carrier = whole ?? guessCarrier(digits);
    const found: FoundInvoice = { invoice: digits, carrier, carrierFromText: Boolean(whole) };
    (INVOICE_LABEL.test(before) ? labeled : plain).push(found);
  }
  // If any number is labeled as a tracking number, unlabeled ones are likely order/product numbers
  return labeled.length > 0 ? labeled : plain;
}

/** The most likely tracking number in the text. */
export function findInvoice(text: string): FoundInvoice | undefined {
  return findInvoices(text)[0];
}
