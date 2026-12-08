/**
 * Demo provider used when VITE_TRACKING_API_URL is empty, so the UI can be tried without any API key.
 * Everything here is fake: names, phone number, places and items.
 * A tracking number ending in "0000" simulates "not found".
 */
import { TrackingError, type TrackingEvent, type TrackingProvider } from '@taekbae-eodijjeum/tracker';

const HUBS = ['옥천 HUB', '대전 HUB', '곤지암 HUB', '군포 터미널', '부산 HUB', '청원 HUB'];
const BRANCHES = ['서울 마포 대리점', '서울 강남 대리점', '경기 성남 대리점', '인천 연수 대리점', '부산 해운대 대리점'];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export const demoProvider: TrackingProvider = {
  name: 'demo',
  async track({ carrierId, invoice }) {
    await new Promise((r) => setTimeout(r, 700));
    if (invoice.endsWith('0000')) throw new TrackingError('not_found');
    const h = hash(invoice);
    const stage = h % 4; // stages 0-3
    const origin = HUBS[h % HUBS.length];
    const hub = HUBS[(h >>> 3) % HUBS.length];
    const branch = BRANCHES[(h >>> 5) % BRANCHES.length];
    const now = Date.now();
    const hour = 3600_000;

    const timeline: TrackingEvent[] = [
      { time: new Date(now - 30 * hour).toISOString(), location: origin, description: '상품을 인수했어요', status: 'accepted' },
      { time: new Date(now - 22 * hour).toISOString(), location: origin, description: '터미널에서 출고했어요', status: 'in_transit' },
      { time: new Date(now - 14 * hour).toISOString(), location: hub, description: '간선 터미널에 도착했어요', status: 'in_transit' },
      { time: new Date(now - 6 * hour).toISOString(), location: branch, description: '배송지 근처 대리점에 도착했어요', status: 'in_transit' },
      { time: new Date(now - 3 * hour).toISOString(), location: branch, description: '배송 기사님이 출발했어요', status: 'out_for_delivery' },
      { time: new Date(now - 20 * 60_000).toISOString(), location: '받는 분 주소지', description: '문 앞에 두고 갔어요', status: 'delivered' },
    ];
    const visibleCount = [1, 4, 5, 6][stage];
    const events = timeline.slice(0, visibleCount).reverse();

    return {
      carrierId,
      invoice,
      status: events[0].status,
      recipient: '김*진',
      itemName: ['포근한 니트 가디건', '핸드드립 원두 세트', '무선 이어폰', '향초 선물 세트'][h % 4],
      courierPhone: stage >= 2 ? '010-1234-5678' : undefined,
      events,
      updatedAt: new Date().toISOString(),
    };
  },
};
