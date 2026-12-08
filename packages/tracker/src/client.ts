import type { TrackingProvider, TrackingResult } from './types.ts';

export type TrackingClientOptions = {
  provider: TrackingProvider;
  /**
   * How long a result stays fresh. Within this window the cached result is returned
   * instead of calling the provider again, which saves API quota. Default: 0 (no cache).
   */
  cacheTtlMs?: number;
  /** Clock override for tests */
  now?: () => number;
};

export type TrackingClient = {
  /** Fetches a result, reusing a fresh cached one and sharing concurrent identical requests. */
  track(carrierId: string, invoice: string): Promise<TrackingResult>;
  /** Milliseconds until a result fetched at `updatedAt` may be refreshed. 0 means now. */
  msUntilRefresh(updatedAt?: string): number;
  clearCache(): void;
};

/** Milliseconds left until `updatedAt + ttlMs`. Returns 0 for missing or future timestamps. */
export function msUntilRefresh(updatedAt: string | undefined, ttlMs: number, now = Date.now()): number {
  if (!updatedAt) return 0;
  const elapsed = now - Date.parse(updatedAt);
  if (!Number.isFinite(elapsed) || elapsed < 0) return 0;
  return Math.max(0, ttlMs - elapsed);
}

/**
 * Wraps a provider with an in-memory cache and request de-duplication.
 *
 * @example
 * const client = createTrackingClient({ provider, cacheTtlMs: 30 * 60_000 });
 * const result = await client.track('kr.cjlogistics', '123456789012');
 */
export function createTrackingClient(options: TrackingClientOptions): TrackingClient {
  const { provider, cacheTtlMs = 0 } = options;
  const now = options.now ?? Date.now;
  const recent = new Map<string, TrackingResult>();
  const inflight = new Map<string, Promise<TrackingResult>>();

  const left = (updatedAt?: string) => msUntilRefresh(updatedAt, cacheTtlMs, now());

  return {
    track(carrierId, invoice) {
      const key = `${carrierId}:${invoice}`;
      const cached = recent.get(key);
      if (cached && left(cached.updatedAt) > 0) return Promise.resolve(cached);
      const pending = inflight.get(key);
      if (pending) return pending;
      const p = provider
        .track({ carrierId, invoice })
        .then((data) => {
          recent.set(key, data);
          return data;
        })
        .finally(() => inflight.delete(key));
      inflight.set(key, p);
      return p;
    },
    msUntilRefresh: left,
    clearCache() {
      recent.clear();
    },
  };
}
