// All numbers below are made up for testing. Do not put real tracking numbers in tests.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TrackingError,
  createHttpRelayProvider,
  createTrackerDeliveryProvider,
  createTrackingClient,
  findInvoices,
  guessCarrier,
  maskName,
  msUntilRefresh,
  type TrackingProvider,
} from '../src/index.ts';

test('guessCarrier uses length and prefix', () => {
  assert.equal(guessCarrier('1234567890123')?.id, 'kr.epost');
  assert.equal(guessCarrier('12345678901')?.id, 'kr.logen');
  assert.equal(guessCarrier('5123-4567-8901')?.id, 'kr.cjlogistics');
  assert.equal(guessCarrier('12345'), undefined);
});

test('findInvoices picks the labeled number and skips phone numbers and prices', () => {
  const sms = '[롯데택배] 주문번호 2026120512345 상품이 발송되었습니다. 운송장번호 2345-6789-0123 문의 010-1234-5678, 결제 12,000원';
  const found = findInvoices(sms);
  assert.equal(found.length, 1);
  assert.equal(found[0].invoice, '234567890123');
  assert.equal(found[0].carrier?.id, 'kr.lotte');
  assert.equal(found[0].carrierFromText, true);
});

test('maskName hides the middle of a name', () => {
  assert.equal(maskName('홍길동'), '홍*동');
  assert.equal(maskName('김진'), '김*');
  assert.equal(maskName('김*진'), '김*진');
  assert.equal(maskName(''), undefined);
});

test('client caches fresh results and de-duplicates concurrent calls', async () => {
  let calls = 0;
  const provider: TrackingProvider = {
    name: 'fake',
    async track({ carrierId, invoice }) {
      calls++;
      return { carrierId, invoice, status: 'in_transit', events: [], updatedAt: new Date().toISOString() };
    },
  };
  const client = createTrackingClient({ provider, cacheTtlMs: 60_000 });
  await Promise.all([client.track('kr.hanjin', '1234567890'), client.track('kr.hanjin', '1234567890')]);
  await client.track('kr.hanjin', '1234567890');
  assert.equal(calls, 1);
  assert.equal(msUntilRefresh(undefined, 1000), 0);
});

test('http relay maps 404 to not_found and normalizes bodies', async () => {
  const fakeFetch = (async (url: string) => {
    if (url.includes('invoice=000000000')) return new Response('{}', { status: 404 });
    return Response.json({ status: 'weird', events: [{ time: '2026-01-01T00:00:00Z', status: 'delivered' }] });
  }) as typeof fetch;
  const relay = createHttpRelayProvider({ url: 'https://relay.example/track', fetch: fakeFetch });
  await assert.rejects(relay.track({ carrierId: 'kr.epost', invoice: '000000000' }), (e) => e instanceof TrackingError && e.reason === 'not_found');
  const r = await relay.track({ carrierId: 'kr.epost', invoice: '1234567890123' });
  assert.equal(r.status, 'accepted');
  assert.equal(r.events[0].status, 'delivered');
});

test('tracker.delivery provider maps statuses and masks the recipient', async () => {
  const fakeFetch = (async () =>
    Response.json({
      data: {
        track: {
          lastEvent: { time: '2026-01-02T09:00:00+09:00', status: { code: 'OUT_FOR_DELIVERY' }, contact: { phoneNumber: '+821000000000' } },
          events: { edges: [{ node: { time: '2026-01-01T09:00:00+09:00', status: { code: 'IN_TRANSIT', name: 'In transit' } } }] },
          recipient: { name: '홍길동' },
        },
      },
    })) as typeof fetch;
  const provider = createTrackerDeliveryProvider({ clientId: 'example-id', clientSecret: 'example-secret', fetch: fakeFetch });
  const r = await provider.track({ carrierId: 'kr.cjlogistics', invoice: '512345678901' });
  assert.equal(r.status, 'out_for_delivery');
  assert.equal(r.recipient, '홍*동');
  assert.equal(r.courierPhone, '010-0000-0000');
  assert.equal(r.events[0].description, 'In transit');
});

test('tracker.delivery provider refuses to run without credentials', async () => {
  const provider = createTrackerDeliveryProvider({ clientId: '', clientSecret: '' });
  await assert.rejects(provider.track({ carrierId: 'kr.epost', invoice: '1234567890123' }), (e) => e instanceof TrackingError && e.reason === 'auth');
});
