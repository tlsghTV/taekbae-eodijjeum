[English](README.md) · **한국어**

# @taekbae-eodijjeum/tracker

토스·앱인토스 SDK나 UI 프레임워크에 의존하지 않는 한국 택배 조회 모듈입니다.
브라우저, Node.js(22.18 이상), `fetch`가 있는 엣지 런타임에서 동작합니다.

- 주요 국내 택배사 목록 (ID는 tracker.delivery 형식, 예: `kr.cjlogistics`)
- 송장번호로 택배사 추정, 다시 찾아볼 택배사 목록
- 배송 안내 문자에서 송장번호 찾기
- API 업체를 바꿀 수 있는 `TrackingProvider` 인터페이스
- `createTrackingClient`: 메모리 캐시와 동시 요청 합치기

**API 키나 서버 주소는 들어 있지 않습니다.** 각자 준비하세요.

## API

| 내보내는 것 | 설명 |
|---|---|
| `KOREAN_CARRIERS`, `findCarrier(id)` | 택배사 목록 (`id`, 한글 `name`, 고객센터 `tel`) |
| `normalizeInvoice`, `isValidInvoice`, `formatInvoice` | 숫자만 남기기 / 9~15자리 검사 / `1234 5678 9012` 형식 |
| `guessCarrier(invoice)` | 자릿수·앞자리로 추정. 형식이 겹치므로 사용자가 바꿀 수 있게 하세요. |
| `alternativeCarriers(invoice, excludeId)` | 형식이 겹치는 택배사 최대 3곳 |
| `findInvoices(text)`, `findInvoice(text)` | 글에서 송장번호·택배사 찾기. 전화번호·금액·날짜·주문번호는 최대한 걸러냅니다. |
| `createTrackingClient({ provider, cacheTtlMs })` | `track(carrierId, invoice)`, `msUntilRefresh(updatedAt)`, `clearCache()` |
| `createHttpRelayProvider({ url })` | **내 중계 서버**를 부르는 클라이언트용 공급자: `GET {url}?carrier=&invoice=` |
| `createTrackerDeliveryProvider({ clientId, clientSecret })` | tracker.delivery용 예시 공급자. **서버에서만** 쓰세요. 받는 분 이름은 기본으로 가립니다. |
| `TrackingError` | `reason`: `not_found`, `network`, `timeout`, `busy`, `auth`, `server` |
| `normalizeResult`, `maskName` | 공급자를 직접 만들 때 쓰는 도우미 |

## 공급자 만들기

```ts
import { TrackingError, type TrackingProvider } from '@taekbae-eodijjeum/tracker';

export const myProvider: TrackingProvider = {
  name: 'my-vendor',
  async track({ carrierId, invoice, signal }) {
    const res = await fetch(/* 내 서버에서, 내 키로, 업체 API 호출 */);
    if (res.status === 404) throw new TrackingError('not_found');
    const data = await res.json();
    return {
      carrierId,
      invoice,
      status: 'in_transit', // 업체 상태값을 DeliveryStatus로 변환
      events: [],           // 최신이 앞
      updatedAt: new Date().toISOString(),
    };
  },
};
```

API 키를 가진 공급자는 브라우저나 미니앱에서 실행하지 마세요.
[../../docs/ko/02-api-keys-on-the-server.md](../../docs/ko/02-api-keys-on-the-server.md)를 참고하세요.

## 빌드와 테스트

```bash
npm install
npm test        # node --test (Node가 TypeScript 테스트를 바로 실행)
npm run build   # dist/ 생성 (ESM + .d.ts)
```

테스트에는 지어낸 번호만 씁니다. 실제 송장번호는 넣지 말아 주세요.
