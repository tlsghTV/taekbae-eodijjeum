**English** · [한국어](README.ko.md)

# @taekbae-eodijjeum/tracker

Korean parcel tracking toolkit with no dependency on Toss / Apps in Toss SDKs or any UI framework.
Works in browsers, Node.js (22.18+) and edge runtimes that provide `fetch`.

- Carrier list for major Korean carriers (IDs in the tracker.delivery format, e.g. `kr.cjlogistics`)
- Carrier guess from a tracking number (송장번호), and alternatives to retry
- Tracking-number extraction from pasted Korean shipping SMS
- A `TrackingProvider` interface so the API vendor can be swapped
- `createTrackingClient`: in-memory cache and de-duplication of concurrent requests

**No API keys or server addresses are included.** Bring your own.

## API

| Export | Description |
|---|---|
| `KOREAN_CARRIERS`, `findCarrier(id)` | Carrier list (`id`, Korean `name`, customer-service `tel`) |
| `normalizeInvoice`, `isValidInvoice`, `formatInvoice` | Keep digits only / 9–15 digit check / `1234 5678 9012` |
| `guessCarrier(invoice)` | Suggestion from length and prefix. Formats overlap, so let users change it. |
| `alternativeCarriers(invoice, excludeId)` | Up to 3 carriers with overlapping formats |
| `findInvoices(text)`, `findInvoice(text)` | Extract numbers and carriers from text; skips phone numbers, prices, dates and order numbers on a best-effort basis |
| `createTrackingClient({ provider, cacheTtlMs })` | `track(carrierId, invoice)`, `msUntilRefresh(updatedAt)`, `clearCache()` |
| `createHttpRelayProvider({ url })` | Client-side provider that calls **your** relay: `GET {url}?carrier=&invoice=` |
| `createTrackerDeliveryProvider({ clientId, clientSecret })` | **Server-side only** example provider for tracker.delivery. Masks recipient names by default. |
| `TrackingError` | `reason`: `not_found`, `network`, `timeout`, `busy`, `auth`, `server` |
| `normalizeResult`, `maskName` | Helpers for writing your own providers |

## Writing a provider

```ts
import { TrackingError, type TrackingProvider } from '@taekbae-eodijjeum/tracker';

export const myProvider: TrackingProvider = {
  name: 'my-vendor',
  async track({ carrierId, invoice, signal }) {
    const res = await fetch(/* your vendor, with your key, on your server */);
    if (res.status === 404) throw new TrackingError('not_found');
    const data = await res.json();
    return {
      carrierId,
      invoice,
      status: 'in_transit', // map the vendor's status to a DeliveryStatus
      events: [],           // newest first
      updatedAt: new Date().toISOString(),
    };
  },
};
```

Never run a provider that holds an API key in a browser or mini-app.
See [../../docs/en/02-api-keys-on-the-server.md](../../docs/en/02-api-keys-on-the-server.md).

## Build and test

```bash
npm install
npm test        # node --test (Node runs the TypeScript tests directly)
npm run build   # emits dist/ (ESM + .d.ts)
```

Tests use made-up numbers only. Please keep it that way.
