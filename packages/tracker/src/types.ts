/** Normalized delivery stage, independent of any API vendor. */
export type DeliveryStatus =
  | 'accepted' // the carrier has received the parcel
  | 'in_transit' // moving between hubs
  | 'out_for_delivery' // on the final delivery route
  | 'delivered'
  | 'exception'; // delivery failed or needs attention

export const DELIVERY_STATUSES: readonly DeliveryStatus[] = [
  'accepted',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'exception',
];

export type TrackingEvent = {
  /** ISO 8601 timestamp */
  time: string;
  location: string;
  description: string;
  status: DeliveryStatus;
};

export type TrackingResult = {
  carrierId: string;
  /** Tracking number (digits only) */
  invoice: string;
  status: DeliveryStatus;
  /** Recipient name. Providers in this package mask it (e.g. "Kim*n") by default. */
  recipient?: string;
  /** Item name, if the provider returns one */
  itemName?: string;
  /** Courier's phone number, if the provider returns one */
  courierPhone?: string;
  /** Newest first */
  events: TrackingEvent[];
  /** When this result was fetched (ISO 8601) */
  updatedAt: string;
};

export type TrackingRequest = {
  carrierId: string;
  invoice: string;
  signal?: AbortSignal;
};

/**
 * A tracking API vendor. Implement this to plug in a different API.
 * Providers throw {@link TrackingError} for expected failures.
 */
export interface TrackingProvider {
  readonly name: string;
  track(request: TrackingRequest): Promise<TrackingResult>;
}

export type TrackingErrorReason =
  | 'not_found' // unknown tracking number, or no events yet
  | 'network' // the request never reached the server
  | 'timeout' // the server did not answer in time
  | 'busy' // rate limited; retry later
  | 'auth' // the API key is missing, invalid or expired
  | 'server'; // anything else

export class TrackingError extends Error {
  readonly reason: TrackingErrorReason;
  constructor(reason: TrackingErrorReason, message?: string) {
    super(message ?? reason);
    this.name = 'TrackingError';
    this.reason = reason;
  }
}
