[English](../en/01-tracking-api-options.md) · **한국어**

# 개인 개발자가 쓸 수 있는 한국 택배 조회 API

**아래 내용은 모두 2026-12-08에 링크한 페이지에서 확인했습니다.** 요금과 한도는 바뀔 수 있으니 결정하기 전에
공식 페이지를 다시 확인하세요. **"확인 필요"**로 표시한 항목은 공식 페이지에서 확인하지 못한 내용입니다.

## 택배사 API 대신 통합 API를 쓴 이유

택배 조회 앱은 여러 택배사의 송장번호를 다뤄야 합니다. 그런데 택배사가 직접 제공하는 API는
**택배 계약을 맺은 화주나 플랫폼 판매자**를 위한 것이라, 개인 개발자가 바로 쓰기 어렵습니다.

| 택배사 API | 이용 대상 (확인한 내용) | 출처 |
|---|---|---|
| CJ대한통운 Open API | 계약 전 고객사는 "CJ 영업사원 통해 사전 영업P팀 승인 후" Open API 포털 링크를 받을 수 있습니다. 개인이 직접 가입하는 방법은 안내돼 있지 않고, 요금도 나와 있지 않습니다. | [CJ대한통운 고객센터](https://docs.channel.io/cjlogistics/ko/articles/-CJ%EB%8C%80%ED%95%9C%ED%86%B5%EC%9A%B4-Open-API-f96f7c4c) |
| 쿠팡 Open API | **확인 필요.** 공식 개발자 사이트(developers.coupang.com)가 확인 시점에 HTTP 403으로 열리지 않았습니다. 연동 업체 안내에는 판매자 등록 후 판매자센터(Wing)에서 키를 발급한다고 돼 있지만, 공식 페이지로는 확인하지 못했습니다. | — |
| 스윗트래커 배송추적 API | API 문서(v1.5)에 "스윗트래커와의 계약을 통해 배송정보 연동을 원하는 파트너에게 제공되는 API"라고 돼 있고, 아이디와 키는 담당자를 통해 받습니다. 요금: **확인 필요.** | [smartAPI Trace API v1.5 (PDF)](https://img.sweettracker.net/smartapi_doc/smartAPI_Trace%20API_v1.5.pdf) |

그래서 여러 택배사를 조회하는 작은 앱이라면, 개인에게도 키를 발급하는 **통합 API**가 현실적인 선택입니다.

## 선택지

### 1. tracker.delivery (통합 API, 직접 가입)

이 저장소의 예시 공급자(`createTrackerDeliveryProvider`)가 이 API를 대상으로 합니다.

| 항목 | 공식 페이지 내용 |
|---|---|
| 요금제 | Free($0), Pro, Business, Enterprise(별도 협의). 세금 별도. |
| Pro·Business 가격 | 요금 페이지에 금액이 두 개씩 표시됩니다(Pro: 월 $75, 월 $49.99 / Business: 월 $350, 월 $199.99). 어느 쪽이 현재 가격인지: **확인 필요.** |
| 무료 요금제 키 | 단기 자격증명으로 21일마다 갱신해야 하고, 만료되면 콘솔에서 직접 다시 발급합니다. Pro 이상은 만료 기간이 없습니다. |
| 월 한도 | 월 고유 송장번호 수(soft 한도): Business 미만 기본 10,000개, Business 이상 기본 100,000개. 추가 비용 없이 상향을 요청할 수 있습니다. |
| 호출 제한 | 초당 API 호출 10회(기본 할당량). |
| 인증 | `POST https://apis.tracker.delivery/graphql`에 `Authorization: TRACKQL-API-KEY <client_id>:<client_secret>` 헤더. Client Secret은 "외부에 노출되지 않도록 주의"해야 하고, 발급 후 다시 볼 수 없습니다. |
| 주기적 조회 | Track API를 주기적으로 Polling하는 방법은 권장하지 않고 웹훅을 권장합니다. 권장 Timeout은 최대 15초입니다. |
| 직접 운영 | 오픈소스 "Delivery Tracker Core"는 라이선스에 따라 무료로 쓸 수 있습니다. |

출처: [요금](https://tracker.delivery/pricing), [할당량](https://tracker.delivery/docs/quotas),
[인증](https://tracker.delivery/docs/authentication), [Tracking API](https://tracker.delivery/docs/tracking-api),
[이용약관](https://tracker.delivery/policies/terms).

### 2. 공공데이터포털 우체국 API

무료지만 **우체국 택배만** 조회할 수 있습니다.

| 항목 | 공식 페이지 내용 |
|---|---|
| 우체국 종적 조회 (15035122) | 등기번호로 국내·국제 배송 내역을 조회합니다. REST, XML. 비용 부과 없음(무료)으로 표시돼 있습니다. |
| 국내등기종적조회 (15000390) | 개발계정 트래픽 10,000(단위가 하루인지: **확인 필요**). 활용 승인은 자동 승인입니다. |
| 키 | data.go.kr에서 활용 신청 후 인증키를 받습니다. |

출처: [data.go.kr 15035122](https://www.data.go.kr/data/15035122/openapi.do),
[data.go.kr 15000390](https://www.data.go.kr/data/15000390/openapi.do).

### 3. 해외 배송 추적 API

AfterShip, TrackingMore, Ship24 같은 서비스는 요금을 공개하고 있지만, **한국 국내 택배사를 얼마나 지원하는지는
확인 필요**입니다. 각 서비스 페이지에서 직접 비교하세요.

## 고르는 기준

- 여러 국내 택배사, 적은 예산 → 직접 가입할 수 있는 통합 API (1번)
- 우체국만 → 공공데이터포털 API (2번)
- 사업자로 택배 계약이 이미 있음 → 그 택배사의 API

어느 쪽이든 **API 키는 각자 발급받아야 하고**, 서버에 둬야 합니다.
[02 · API 키는 서버에](02-api-keys-on-the-server.md)를 참고하세요.
