import { normalizeResult } from '../normalize.ts';
import { TrackingError, type TrackingProvider } from '../types.ts';

export type HttpRelayProviderOptions = {
  /**
   * URL of YOUR relay server (see docs/en/02-api-keys-on-the-server.md).
   * Never point a client app directly at a paid tracking API with your key.
   */
  url: string;
  /** Per-request timeout. Default: 15 seconds. */
  timeoutMs?: number;
  /** Retry once when the relay answers 503 (honoring Retry-After, capped at 3 s). Default: true. */
  retryOnBusy?: boolean;
  /** Custom fetch (tests, polyfills) */
  fetch?: typeof fetch;
};

/**
 * Calls a relay server that holds the API key on the server side.
 *
 * Contract expected from the relay (you implement it):
 *   GET {url}?carrier={carrierId}&invoice={digits}
 *   200 → TrackingResult JSON, 400/404 → not found, 503 → busy (retry), other → server error
 *
 * Safe for browsers and mini-apps: the client only knows the relay URL, not the API key.
 */
export function createHttpRelayProvider(options: HttpRelayProviderOptions): TrackingProvider {
  const { url, timeoutMs = 15_000, retryOnBusy = true } = options;
  const doFetch = options.fetch ?? ((input, init) => fetch(input, init));
  const sep = url.includes('?') ? '&' : '?';

  return {
    name: 'http-relay',
    async track({ carrierId, invoice, signal }) {
      const target = `${url}${sep}carrier=${encodeURIComponent(carrierId)}&invoice=${encodeURIComponent(invoice)}`;
      for (let attempt = 0; ; attempt++) {
        const res = await fetchWithTimeout(doFetch, target, timeoutMs, signal);
        if (res.status === 404 || res.status === 400) throw new TrackingError('not_found');
        if (res.status === 503 && attempt === 0 && retryOnBusy) {
          const wait = Math.min(3, Number(res.headers.get('Retry-After')) || 1.5) * 1000;
          await new Promise((r) => setTimeout(r, wait));
          continue;
        }
        if (!res.ok) throw new TrackingError('server', `HTTP ${res.status}`);
        let body: unknown;
        try {
          body = await res.json();
        } catch {
          throw new TrackingError('server', 'invalid JSON');
        }
        return normalizeResult(body, carrierId, invoice);
      }
    },
  };
}

/** fetch with a timeout; maps failures to 'timeout' or 'network'. */
export async function fetchWithTimeout(
  doFetch: typeof fetch,
  input: string,
  ms: number,
  outer?: AbortSignal,
  init: RequestInit = {},
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  const onOuterAbort = () => ctrl.abort();
  outer?.addEventListener('abort', onOuterAbort);
  try {
    return await doFetch(input, { ...init, signal: ctrl.signal });
  } catch {
    if (ctrl.signal.aborted) throw new TrackingError('timeout');
    throw new TrackingError('network');
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', onOuterAbort);
  }
}
