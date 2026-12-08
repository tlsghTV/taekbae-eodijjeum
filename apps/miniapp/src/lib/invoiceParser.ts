/**
 * Finds tracking numbers in copied text (a bare number or a whole shipping SMS).
 * The parsing lives in @taekbae-eodijjeum/tracker; this maps carriers to the app's Carrier type.
 */
import * as tracker from '@taekbae-eodijjeum/tracker';
import { findCarrier, type Carrier } from './carriers.ts';

export type FoundInvoice = Omit<tracker.FoundInvoice, 'carrier'> & { carrier?: Carrier };

export function findInvoices(text: string): FoundInvoice[] {
  return tracker.findInvoices(text).map((f) => ({ ...f, carrier: f.carrier ? findCarrier(f.carrier.id) : undefined }));
}
