[English](README.md) · **한국어**

# 택배 어디쯤

**앱인토스**용 택배 조회 미니앱과, 프레임워크에 의존하지 않고 다시 쓸 수 있는
**한국 택배 조회 모듈**(`packages/tracker`)입니다.

> **실제 서비스 중인 앱의 학습·참고용 공개본입니다.** 서버 코드, API 키, 배포 설정은 들어 있지 않습니다.
> 내려받으면 바로 **가짜 데이터로 동작하는 데모 모드**로 실행됩니다. 실제 택배를 조회하려면
> **API 키를 각자 발급받고** 중계 서버를 직접 운영해야 합니다.

## 스크린샷

<!-- 스크린샷 자리: 데모 모드 화면을 넣으세요 (실제 송장번호·이름 금지). -->
_준비 중입니다._

## 기능 (미니앱)

- 배송 문자를 통째로 붙여넣으면 송장번호와 택배사를 알아서 찾습니다 (여러 개도 한 번에).
- 복사한 송장번호 자동 찾기 (사용자가 켰을 때만, 앱을 열 때 확인).
- 송장번호 자릿수·앞자리로 택배사를 추정하고 언제든 바꿀 수 있습니다. 추정한 택배사에 기록이 없으면
  자릿수가 겹치는 택배사를 최대 3곳까지 한 번 더 찾아봅니다.
- 홈: 오고 있는 택배를 도착이 가까운 순서로 보여 주고, 택배마다 재조회 대기 시간을 둡니다.
- 상세: 배송 단계, 배송 기록, 기사님·고객센터 전화, 복사, 공유, 별명, 삭제 후 되돌리기.
- 기록: 도착한 택배 목록. **이 기기에만** 저장됩니다.
- 배너 광고 (직접 광고 ID를 넣었을 때만).

## 폴더 구조

```
apps/miniapp/        앱인토스 미니앱 (React 18 + TypeScript + Vite + TDS Mobile)
  src/screens/       홈·조회·기록·상세 화면
  src/lib/           앱 로직: 저장, 클립보드, SDK 래퍼, packages/tracker를 감싼 얇은 어댑터
packages/tracker/    SDK에 의존하지 않는 택배 조회 모듈 (브라우저, Node.js, 엣지 런타임)
docs/en, docs/ko/    배경 문서 (영어 / 한국어)
```

```
 미니앱 화면 ──▶ apps/miniapp/src/lib/tracking.ts ──▶ @taekbae-eodijjeum/tracker
                                                       ├─ 택배사 감지, 문자 파싱
                                                       ├─ createTrackingClient (캐시, 중복 요청 합치기)
                                                       └─ 공급자(provider)
                                                           ├─ createHttpRelayProvider   → 내 중계 서버 (앱에서)
                                                           └─ createTrackerDeliveryProvider → 업체 API (서버에서만)
```

미니앱은 택배 조회 업체를 직접 부르지 않습니다. 이유: [docs/ko/02-api-keys-on-the-server.md](docs/ko/02-api-keys-on-the-server.md)

## tracker 모듈 사용 예시

```ts
import {
  findInvoices,
  guessCarrier,
  createTrackingClient,
  createHttpRelayProvider,
} from '@taekbae-eodijjeum/tracker';

// 1. 붙여넣은 문자에서 찾기 (네트워크·키 필요 없음)
const [found] = findInvoices('[CJ대한통운] 운송장번호 5123-4567-8901 배송 예정입니다');
// → { invoice: '512345678901', carrier: { id: 'kr.cjlogistics', ... }, carrierFromText: true }

guessCarrier('1234567890123')?.name; // → '우체국택배'

// 2. 브라우저·미니앱에서는 내 중계 서버를 부릅니다 (키는 서버에)
const client = createTrackingClient({
  provider: createHttpRelayProvider({ url: 'https://your-relay.example.com/track' }),
  cacheTtlMs: 30 * 60_000,
});
const result = await client.track('kr.cjlogistics', found.invoice);
```

**서버**에서는 각자의 키로 업체 API를 부릅니다:

```ts
import { createTrackerDeliveryProvider } from '@taekbae-eodijjeum/tracker';

const provider = createTrackerDeliveryProvider({
  clientId: process.env.TRACKER_CLIENT_ID!, // 각자 발급받은 값, 절대 커밋 금지
  clientSecret: process.env.TRACKER_CLIENT_SECRET!,
});
```

다른 API 업체를 쓰려면 `TrackingProvider` 인터페이스(`name` + `track()`)를 구현하세요.
자세한 내용: [packages/tracker/README.ko.md](packages/tracker/README.ko.md)

## 로컬 실행

필요: Node.js 22.18 이상 (24 권장)

```bash
npm run setup     # packages/tracker, apps/miniapp 설치
npm test          # tracker 단위 테스트
npm run dev       # 데모 모드 개발 서버 → http://localhost:5173
npm run build     # 타입 검사 + 출시 빌드 (+ .ait 번들)
npm run lint
```

데모 모드에서는 모든 조회가 가짜 데이터를 돌려주고, `0000`으로 끝나는 번호는 "조회 결과 없음"을 흉내 냅니다.
앱인토스 설정(콘솔, 샌드박스 앱, 배포)은 공식 문서와
[toss/apps-in-toss-examples](https://github.com/toss/apps-in-toss-examples)를 따르세요.
`apps/miniapp/apps-in-toss.config.ts`의 `appName`은 각자 등록한 값으로 바꾸세요.

## 환경변수

`apps/miniapp/.env.example`을 `.env.local`(개발) 또는 `.env.production`(출시)으로 복사해 쓰세요.
**`VITE_*` 값은 앱 번들에 그대로 들어가 공개되므로 비밀값을 넣으면 안 됩니다.**

| 변수 | 설명 |
|---|---|
| `VITE_TRACKING_API_URL` | **직접 운영하는** 중계 서버 주소. 비우면 데모 모드. |
| `VITE_AD_BANNER_ID` | 앱인토스 콘솔에서 발급받은 배너 광고 그룹 ID. 비우면 광고 없음. |

**API 키:** 이 코드를 쓰는 사람은 택배 조회 API 키를 각자 발급받아 서버에 둬야 합니다. 이 저장소에는
키도 서버 주소도 없습니다. 선택지와 비용: [docs/ko/01-tracking-api-options.md](docs/ko/01-tracking-api-options.md)

## 문서

1. [개인 개발자가 쓸 수 있는 한국 택배 조회 API](docs/ko/01-tracking-api-options.md)
2. [외부 API 키는 앱이 아니라 서버에](docs/ko/02-api-keys-on-the-server.md)
3. [출시 후 청소년 이용불가로 분류된 일](docs/ko/03-age-rating-after-launch.md)

## 보안

[SECURITY.md](SECURITY.md)를 참고하세요. 이슈에 실제 송장번호나 개인정보를 올리지 말아 주세요.

## 라이선스

[MIT](LICENSE) © 2026 Seunghyun Shin. 외부 패키지는 각자의 라이선스를 따릅니다.
