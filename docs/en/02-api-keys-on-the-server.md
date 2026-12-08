**English** · [한국어](../ko/02-api-keys-on-the-server.md)

# Keep external API keys on a server, not in the app

> The production app has its own relay server. **Because it is a live service, its code, address and security
> settings are not published.** This document explains the principle and a general structure only.

## Why the key cannot live in the app

A mini-app is a web page. Everything in its bundle is downloaded to every user's phone, including
environment values such as `VITE_*`. Minifying or obfuscating does not hide a string. If a tracking API key is
in the app:

- Anyone can extract it and call the API **on your quota and your bill**.
- Rotating it requires shipping a new app version, and the leaked key keeps working until then.
- You cannot tell your own users' calls apart from abuse.

Some providers say this explicitly. For example, tracker.delivery states that the client secret must not be
exposed externally ([authentication docs](https://tracker.delivery/docs/authentication), checked 2026-12-08).

## Structure

```
┌─────────────┐  carrier + tracking number   ┌──────────────────┐  API key (secret)  ┌──────────────────┐
│  Mini-app   │ ───────────────────────────▶ │  Your relay      │ ─────────────────▶ │  Tracking API    │
│  (no key)   │ ◀─────────────────────────── │  server          │ ◀───────────────── │  (vendor)        │
└─────────────┘   only the fields the UI     │  key in a secret │                    └──────────────────┘
                  needs (name masked)        │  store / env var │
                                             └──────────────────┘
```

- The app knows only the relay URL (`VITE_TRACKING_API_URL`). In this repository it calls the relay through
  `createHttpRelayProvider` from `packages/tracker`.
- The relay holds the key in a secret store, calls the vendor (for example with
  `createTrackerDeliveryProvider`), and returns a reduced result.

## What a relay should do (general checklist)

These are general recommendations, not a description of any particular server.

1. **Keep the key out of code and git.** Use the hosting platform's secret store or environment variables.
   Commit only an example file with empty values.
2. **Validate input.** Accept only known carrier IDs and digit-only tracking numbers of a plausible length.
   Never forward arbitrary parameters to the vendor.
3. **Return only what the UI needs.** Mask personal data such as the recipient's name before it leaves the
   server.
4. **Cache results** for a reasonable time, so repeated lookups do not spend quota.
5. **Limit request rates** so one client cannot exhaust your monthly quota.
6. **Restrict who can call it.** Browser origin checks (CORS) help, but an `Origin` header can be forged by
   non-browser clients, so they are not authentication. For stronger protection, identify real users. Apps in
   Toss offers a server-side user identification flow
   ([user identification key](https://developers-apps-in-toss.toss.im/guide/authentication/anonymous-key-auth-code)).
7. **Set timeouts and fail safely**, and do not leak vendor error details to clients.
8. **Monitor usage** and rotate keys if anything looks wrong.

## Server examples

Setting up an Apps in Toss project and calling server APIs is covered by the official examples, so it is not
repeated here: [toss/apps-in-toss-examples](https://github.com/toss/apps-in-toss-examples).
