**English** · [한국어](../ko/01-tracking-api-options.md)

# Korean parcel tracking APIs an individual developer can use

> Terms used below: a **tracking number** (송장번호, *songjang beonho*) identifies a parcel.
> **CJ대한통운** (CJ Logistics) is one of Korea's largest parcel carriers. **쿠팡** (Coupang) is a major Korean
> e-commerce company that also runs its own delivery network.

**All facts below were checked on the linked pages on 2026-12-08.** Prices and limits change; check the
official page before you decide. Items marked **"Needs verification"** could not be confirmed on an official
page.

## Why an aggregator API instead of each carrier's API

A tracking app needs to handle numbers from many carriers. The carriers' own APIs are designed for
**businesses that have a shipping contract or sell on their platform**, not for individual developers:

| Carrier API | Who can use it (as found) | Source |
|---|---|---|
| CJ대한통운 Open API | Customers before a contract get the Open API portal link only "after approval by the sales team through a CJ sales representative". No self-service sign-up for individuals was described. No price is listed. | [CJ Logistics help center](https://docs.channel.io/cjlogistics/ko/articles/-CJ%EB%8C%80%ED%95%9C%ED%86%B5%EC%9A%B4-Open-API-f96f7c4c) |
| Coupang Open API | **Needs verification.** The official developer site (developers.coupang.com) returned HTTP 403 when checked. Integration vendors' guides describe issuing keys in the seller center (Wing) after seller registration, but this was not confirmed on an official page. | — |
| Sweet Tracker (스윗트래커) Trace API | The API document (v1.5) describes it as provided to partners who want delivery data integration "through a contract with Sweet Tracker"; IDs and keys are delivered by their staff. Price: **Needs verification.** | [smartAPI Trace API v1.5 (PDF)](https://img.sweettracker.net/smartapi_doc/smartAPI_Trace%20API_v1.5.pdf) |

So for a small app that tracks parcels from many carriers, an **aggregator** that issues keys to individuals is
the practical choice.

## Options

### 1. tracker.delivery (aggregator, self-service sign-up)

The example provider in this repository (`createTrackerDeliveryProvider`) targets this API.

| Item | What the official pages say |
|---|---|
| Plans | Free ($0), Pro, Business, Enterprise (custom). Taxes not included. |
| Pro / Business price | The pricing page shows two figures for each (Pro: $75/mo and $49.99/mo; Business: $350/mo and $199.99/mo). Which one is the current price: **Needs verification.** |
| Free plan credentials | "Short-term Credentials require renewal every 21 days." They are reissued manually in the console. Pro and above: credentials without expiry. |
| Monthly quota | Unique tracking numbers per month (soft limit): 10,000 by default below the Business plan, 100,000 for Business and above. Increases can be requested without extra charge. |
| Rate limit | API calls per second: 10 (default quota). |
| Auth | `Authorization: TRACKQL-API-KEY <client_id>:<client_secret>` on `POST https://apis.tracker.delivery/graphql`. The client secret "must not be exposed externally" and cannot be viewed again after issue. |
| Polling | Periodic polling of the Track API is not recommended; webhooks are recommended. Recommended timeout: up to 15 s. |
| Self-hosting | The open-source "Delivery Tracker Core" is free to use under its license. |

Sources: [pricing](https://tracker.delivery/pricing), [quotas](https://tracker.delivery/docs/quotas),
[authentication](https://tracker.delivery/docs/authentication), [tracking API](https://tracker.delivery/docs/tracking-api),
[terms](https://tracker.delivery/policies/terms).

### 2. Korea Post (우체국) open API on the public data portal

Free, but **Korea Post parcels only**.

| Item | What the official pages say |
|---|---|
| "우체국 종적 조회" (dataset 15035122) | Looks up domestic and international delivery history by registered-mail number. REST, XML. Listed as free. |
| "국내등기종적조회" (dataset 15000390) | Development account traffic: 10,000 (the unit is shown on the portal; **Needs verification** whether per day). Approval is automatic. |
| Key | Apply on data.go.kr to receive a service key. |

Sources: [data.go.kr 15035122](https://www.data.go.kr/data/15035122/openapi.do),
[data.go.kr 15000390](https://www.data.go.kr/data/15000390/openapi.do).

### 3. Global tracking APIs

Services such as AfterShip, TrackingMore and Ship24 publish pricing, but **how well they cover Korean domestic
carriers: Needs verification.** Compare on each service's own page.

## Choosing

- Many Korean carriers, small budget → an aggregator with self-service keys (option 1).
- Korea Post only → the public data portal API (option 2).
- Your business already has a carrier contract → that carrier's own API.

Whichever you choose, **get your own API key** and keep it on a server. See
[02 · Keep API keys on the server](02-api-keys-on-the-server.md).
