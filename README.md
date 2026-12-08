**English** · [한국어](README.ko.md)

# 택배 어디쯤 (Taekbae Eodijjeum) — "Where's my parcel?"

A parcel-tracking mini-app for **Apps in Toss**, plus a reusable, framework-independent
**Korean parcel tracking toolkit** (`packages/tracker`).

> **Korean terms used in this project**
> - **Toss** (토스): a widely used Korean finance app.
> - **Apps in Toss** (앱인토스): Toss's platform for publishing mini-apps that run inside the Toss app.
> - **택배** (*taekbae*): parcel delivery. **송장번호** (*songjang beonho*): tracking number.
> - **CJ대한통운** (CJ Logistics): one of Korea's largest parcel carriers. Others supported here: 우체국 (Korea Post),
>   한진 (Hanjin), 롯데 (Lotte), 로젠 (Logen), 쿠팡 (Coupang) and convenience-store parcel services (CU, GS25).
> - **TDS**: Toss Design System, the UI component library for Toss mini-apps.

> **This is a learning/reference version of a live app.** It contains no server code, no API keys and no
> deployment settings. It runs out of the box in **demo mode with fake data**. To track real parcels you must
> **get your own tracking API key** and run your own relay server.

## Screenshots

<!-- Screenshot placeholder: add demo-mode screenshots here (never real tracking numbers or names). -->
_Coming soon._

## Features (mini-app)

- Paste a whole shipping SMS: tracking numbers and carriers are extracted automatically (several at once).
- Optional clipboard auto-detect when the app opens (off until the user turns it on).
- Carrier guessed from the number's length and prefix, always changeable; if a guessed carrier has no record,
  up to 3 carriers with overlapping formats are tried once.
- Home: parcels in transit, closest to arrival first; refresh with a per-parcel cooldown.
- Detail: delivery stage, timeline, courier and customer-service phone, copy, share, nickname, delete with undo.
- History: delivered parcels, stored **on the device only**.
- Optional banner ads (only if you set your own ad ID).

## Repository layout

```
apps/miniapp/        Apps in Toss mini-app (React 18 + TypeScript + Vite + TDS Mobile)
  src/screens/       Home, Search, History, Detail screens
  src/lib/           App logic: storage, clipboard, SDK wrappers, and thin adapters over packages/tracker
packages/tracker/    SDK-independent tracking toolkit (works in browsers, Node.js and edge runtimes)
docs/en, docs/ko/    Background documents (English / Korean)
```

```
 Mini-app UI ──▶ apps/miniapp/src/lib/tracking.ts ──▶ @taekbae-eodijjeum/tracker
                                                       ├─ carrier detection, SMS parsing
                                                       ├─ createTrackingClient (cache, de-duplication)
                                                       └─ providers
                                                           ├─ createHttpRelayProvider   → your relay server (app side)
                                                           └─ createTrackerDeliveryProvider → vendor API (server side only)
```

The mini-app never talks to a tracking vendor directly. Why: [docs/en/02-api-keys-on-the-server.md](docs/en/02-api-keys-on-the-server.md).

## Using the tracker module

```ts
import {
  findInvoices,
  guessCarrier,
  createTrackingClient,
  createHttpRelayProvider,
} from '@taekbae-eodijjeum/tracker';

// 1. Parse a pasted SMS (no network, no key needed)
const [found] = findInvoices('[CJ대한통운] 운송장번호 5123-4567-8901 배송 예정입니다');
// → { invoice: '512345678901', carrier: { id: 'kr.cjlogistics', ... }, carrierFromText: true }

guessCarrier('1234567890123')?.name; // → '우체국택배' (Korea Post)

// 2. In a browser or mini-app: call YOUR relay server (it holds the key)
const client = createTrackingClient({
  provider: createHttpRelayProvider({ url: 'https://your-relay.example.com/track' }),
  cacheTtlMs: 30 * 60_000,
});
const result = await client.track('kr.cjlogistics', found.invoice);
```

On your **server**, call the vendor with your own key:

```ts
import { createTrackerDeliveryProvider } from '@taekbae-eodijjeum/tracker';

const provider = createTrackerDeliveryProvider({
  clientId: process.env.TRACKER_CLIENT_ID!, // your own credentials, never committed
  clientSecret: process.env.TRACKER_CLIENT_SECRET!,
});
```

To use another API vendor, implement the `TrackingProvider` interface (`name` + `track()`).
More: [packages/tracker/README.md](packages/tracker/README.md).

## Run locally

Requirements: Node.js 22.18 or later (24 recommended).

```bash
npm run setup     # installs packages/tracker and apps/miniapp
npm test          # tracker unit tests
npm run dev       # mini-app dev server in demo mode → http://localhost:5173
npm run build     # type-check + production build (+ .ait bundle)
npm run lint
```

In demo mode every lookup returns fake data; a number ending in `0000` simulates "not found".
For Apps in Toss setup (console, sandbox app, deployment), follow the official docs and
[toss/apps-in-toss-examples](https://github.com/toss/apps-in-toss-examples). Set your own `appName` in
`apps/miniapp/apps-in-toss.config.ts`.

## Environment variables

Copy `apps/miniapp/.env.example` to `.env.local` (dev) or `.env.production` (release). **All `VITE_*` values
end up in the app bundle and are public; never put secrets there.**

| Variable | Description |
|---|---|
| `VITE_TRACKING_API_URL` | URL of **your own** relay server. Empty → demo mode. |
| `VITE_AD_BANNER_ID` | Banner ad group ID from your Apps in Toss console. Empty → no ads. |

**API keys:** every user of this code must obtain their own tracking API key and keep it on a server. This
repository contains no keys and no server address. Options and costs: [docs/en/01-tracking-api-options.md](docs/en/01-tracking-api-options.md).

## Documents

1. [Korean parcel tracking APIs for individual developers](docs/en/01-tracking-api-options.md)
2. [Keep external API keys on the server](docs/en/02-api-keys-on-the-server.md)
3. [Rated "Not for minors" after launch](docs/en/03-age-rating-after-launch.md)

## Security

See [SECURITY.md](SECURITY.md). Please never post real tracking numbers or personal data in issues.

## License

[MIT](LICENSE) © 2026 Seunghyun Shin. Third-party packages keep their own licenses.
