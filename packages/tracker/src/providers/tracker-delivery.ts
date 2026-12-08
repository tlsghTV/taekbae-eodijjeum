import { maskName } from '../normalize.ts';
import { TrackingError, type DeliveryStatus, type TrackingEvent, type TrackingProvider } from '../types.ts';
import { fetchWithTimeout } from './http-relay.ts';

/**
 * Example provider for the tracker.delivery GraphQL API (https://tracker.delivery).
 *
 * ⚠️ SERVER-SIDE ONLY. This provider sends your client ID and secret with every request.
 * Running it in a browser or mini-app ships your key to every user. Use it inside your own
 * relay server and give clients {@link createHttpRelayProvider} instead.
 *
 * You need your own credentials from the tracker.delivery console. Read them from environment
 * variables or a secret store; never commit them.
 *
 * @example
 * // On your server (Node.js, serverless functions, etc.)
 * const provider = createTrackerDeliveryProvider({
 *   clientId: process.env.TRACKER_CLIENT_ID!,
 *   clientSecret: process.env.TRACKER_CLIENT_SECRET!,
 * });
 * const result = await provider.track({ carrierId: 'kr.cjlogistics', invoice: '123456789012' });
 */
export type TrackerDeliveryProviderOptions = {
  clientId: string;
  clientSecret: string;
  /** Default: https://apis.tracker.delivery/graphql */
  endpoint?: string;
  /** Default: 12 seconds */
  timeoutMs?: number;
  /** Mask the recipient's name (e.g. "홍*동"). Default: true. Turn off only if you really need it. */
  maskRecipient?: boolean;
  fetch?: typeof fetch;
};

const DEFAULT_ENDPOINT = 'https://apis.tracker.delivery/graphql';

/** tracker.delivery status codes → normalized statuses */
const STATUS_MAP: Record<string, DeliveryStatus> = {
  UNKNOWN: 'accepted',
  INFORMATION_RECEIVED: 'accepted',
  AT_PICKUP: 'accepted',
  IN_TRANSIT: 'in_transit',
  OUT_FOR_DELIVERY: 'out_for_delivery',
  AVAILABLE_FOR_PICKUP: 'out_for_delivery',
  ATTEMPT_FAIL: 'exception',
  EXCEPTION: 'exception',
  DELIVERED: 'delivered',
};

const TRACK_QUERY = `
query Track($carrierId: ID!, $trackingNumber: String!) {
  track(carrierId: $carrierId, trackingNumber: $trackingNumber) {
    lastEvent {
      time
      status { code name }
      description
      location { name }
      contact { name phoneNumber }
    }
    events(last: 50) {
      edges {
        node {
          time
          status { code name }
          description
          location { name }
        }
      }
    }
    recipient { name }
  }
}`;

type UpstreamEvent = {
  time?: string | null;
  status?: { code?: string | null; name?: string | null } | null;
  description?: string | null;
  location?: { name?: string | null } | null;
  contact?: { name?: string | null; phoneNumber?: string | null } | null;
};

type UpstreamTrack = {
  lastEvent?: UpstreamEvent | null;
  events?: { edges?: { node?: UpstreamEvent | null }[] | null } | null;
  recipient?: { name?: string | null } | null;
};

type UpstreamResponse = {
  data?: { track?: UpstreamTrack | null } | null;
  errors?: { message?: string; extensions?: { code?: string } }[];
};

export function createTrackerDeliveryProvider(options: TrackerDeliveryProviderOptions): TrackingProvider {
  const { clientId, clientSecret, endpoint = DEFAULT_ENDPOINT, timeoutMs = 12_000, maskRecipient = true } = options;
  const doFetch = options.fetch ?? ((input, init) => fetch(input, init));

  return {
    name: 'tracker.delivery',
    async track({ carrierId, invoice, signal }) {
      if (!clientId || !clientSecret) throw new TrackingError('auth', 'tracker.delivery credentials are missing');

      const res = await fetchWithTimeout(doFetch, endpoint, timeoutMs, signal, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `TRACKQL-API-KEY ${clientId}:${clientSecret}`,
        },
        body: JSON.stringify({ query: TRACK_QUERY, variables: { carrierId, trackingNumber: invoice } }),
      });

      let body: UpstreamResponse;
      try {
        body = (await res.json()) as UpstreamResponse;
      } catch {
        throw new TrackingError('server', `HTTP ${res.status}`);
      }

      // GraphQL may report errors with HTTP 200, so check the body
      const err = body.errors?.[0];
      const code = err?.extensions?.code;
      if (code) {
        if (code === 'NOT_FOUND' || code === 'BAD_REQUEST') throw new TrackingError('not_found', err?.message);
        if (code === 'UNAUTHENTICATED') throw new TrackingError('auth', err?.message);
        if (code === 'FORBIDDEN' && /rate limit/i.test(err?.message ?? '')) throw new TrackingError('busy', err?.message);
        throw new TrackingError('server', err?.message);
      }

      const track = body.data?.track;
      if (!track) throw new TrackingError('not_found');
      const nodes = (track.events?.edges ?? []).map((e) => e?.node).filter((n): n is UpstreamEvent => !!n);
      const events: TrackingEvent[] = nodes
        .filter((n) => n.time)
        .map((n) => ({
          time: n.time as string,
          location: n.location?.name ?? '',
          description: n.description || n.status?.name || '',
          status: STATUS_MAP[n.status?.code ?? 'UNKNOWN'] ?? 'accepted',
        }))
        .sort((a, b) => Date.parse(b.time) - Date.parse(a.time));

      const last = track.lastEvent;
      if (events.length === 0 && !last) throw new TrackingError('not_found');
      // lastEvent is the most reliable current status
      const status: DeliveryStatus = STATUS_MAP[last?.status?.code ?? ''] ?? events[0]?.status ?? 'accepted';
      const phone = last?.contact?.phoneNumber;
      const rawName = track.recipient?.name ?? undefined;

      return {
        carrierId,
        invoice,
        status,
        recipient: maskRecipient ? maskName(rawName) : rawName || undefined,
        // Only show the courier's number while the parcel is out for delivery, and only if it is not masked
        courierPhone: status === 'out_for_delivery' && phone && !phone.includes('X') ? formatKoreanPhone(phone) : undefined,
        events,
        updatedAt: new Date().toISOString(),
      };
    },
  };
}

/** "+821012345678" → "010-1234-5678" */
export function formatKoreanPhone(e164: string): string {
  const local = e164.startsWith('+82') ? `0${e164.slice(3)}` : e164;
  const d = local.replace(/[^0-9]/g, '');
  if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return local;
}
