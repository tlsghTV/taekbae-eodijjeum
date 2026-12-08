import { useCallback, useEffect, useRef, useState } from 'react';
import { TabBar, type TabKey } from './components/TabBar.tsx';
import { HomeTab } from './screens/HomeTab.tsx';
import { SearchTab } from './screens/SearchTab.tsx';
import { HistoryTab } from './screens/HistoryTab.tsx';
import { DetailScreen } from './screens/DetailScreen.tsx';
import { BackButton } from './components/BackButton.tsx';
import { useToast } from '@toss/tds-mobile';
import { closeView, graniteEvent } from '@apps-in-toss/web-framework';
import { FoundInvoiceSheet } from './components/ClipboardFeature.tsx';
import { parcelId, useParcels, type SavedParcel } from './lib/parcels.ts';
import { TrackingError, cooldownLeft, fetchTracking, formatCooldown } from './lib/tracking.ts';
import { useClipboardWatch } from './lib/clipboardWatch.ts';
import type { FoundInvoice } from './lib/invoiceParser.ts';
import { haptic, logEvent } from './lib/native.ts';
import './App.css';

type Route = { tab: TabKey; detail?: string };

const TAB_KEYS: TabKey[] = ['home', 'search', 'history'];

/**
 * Navigation uses the History API.
 * - Switching tabs uses replaceState (so Back does not cycle through tabs)
 * - The detail screen uses pushState (so Back or a swipe returns to the previous tab)
 */
function readRoute(state: unknown): Route {
  const s = (state ?? {}) as Partial<Route>;
  const tab = TAB_KEYS.includes(s.tab as TabKey) ? (s.tab as TabKey) : 'home';
  return { tab, detail: typeof s.detail === 'string' ? s.detail : undefined };
}

export default function App() {
  const store = useParcels();
  const [route, setRoute] = useState<Route>(() => readRoute(history.state));
  const [refreshing, setRefreshing] = useState(false);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const { openToast } = useToast();
  const refreshedOnce = useRef(false);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => setRoute(readRoute(e.state));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const { loaded, parcels, update, upsert } = store;

  const parcelsRef = useRef(parcels);
  useEffect(() => {
    parcelsRef.current = parcels;
  }, [parcels]);

  /** Refreshes the status of several parcels at once */
  const refreshMany = useCallback(
    async (targets: { id: string; carrierId: string; invoice: string }[]) => {
      if (targets.length === 0) return;
      setRefreshing(true);
      await Promise.allSettled(
        targets.map(async (p) => {
          try {
            const data = await fetchTracking(p.carrierId, p.invoice);
            update(p.id, {
              lastStatus: data.status,
              lastEvent: data.events[0]?.description,
              updatedAt: data.updatedAt,
              notFoundSince: undefined,
            });
          } catch (e) {
            // Remember "no record yet" so Home shows that instead of "checking"
            if (e instanceof TrackingError && e.reason === 'not_found') {
              const prev = parcelsRef.current.find((x) => x.id === p.id);
              if (prev && !prev.notFoundSince) update(p.id, { notFoundSince: new Date().toISOString() });
            }
          }
        }),
      );
      setRefreshing(false);
      setCheckedAt(new Date().toISOString());
    },
    [update],
  );

  /**
   * Refreshes parcels in transit. Only parcels past the refresh cooldown are requested again.
   * manual: the user tapped "refresh all". If everything is cooling down, tell them when they can retry.
   */
  const refreshActive = useCallback(
    async (manual = false) => {
      const active = parcelsRef.current.filter((p) => p.lastStatus !== 'delivered');
      const due = active.filter((p) => cooldownLeft(p.updatedAt) === 0);
      if (manual && active.length > 0 && due.length === 0) {
        const soonest = Math.min(...active.map((p) => cooldownLeft(p.updatedAt)));
        openToast(`이미 최신 정보예요. ${formatCooldown(soonest)} 뒤에 다시 확인할 수 있어요`);
        return;
      }
      await refreshMany(due);
    },
    [refreshMany, openToast],
  );
  const refreshActiveManual = useCallback(() => refreshActive(true), [refreshActive]);

  // Refresh parcels in transit once when the app opens (recently checked ones are skipped)
  useEffect(() => {
    if (!loaded || refreshedOnce.current) return;
    refreshedOnce.current = true;
    void refreshActive();
  }, [loaded, refreshActive]);

  /* ---- Auto-detect copied tracking numbers ---- */
  const [found, setFound] = useState<FoundInvoice[] | null>(null);
  const [prefill, setPrefill] = useState<string | null>(null);
  const [searchKey, setSearchKey] = useState(0);
  const clearPrefill = useCallback(() => setPrefill(null), []);
  const clipboard = useClipboardWatch({
    ready: loaded,
    knownInvoices: parcels.map((p) => p.invoice),
    onFound: (list) => {
      void haptic('tickWeak');
      setFound(list);
    },
  });

  const changeTab = useCallback((tab: TabKey) => {
    history.replaceState({ tab }, '');
    setRoute({ tab });
    window.scrollTo(0, 0);
  }, []);

  const openDetail = useCallback(
    (id: string) => {
      history.replaceState({ tab: route.tab }, '');
      history.pushState({ tab: route.tab, detail: id }, '');
      setRoute({ tab: route.tab, detail: id });
      window.scrollTo(0, 0);
    },
    [route.tab],
  );

  /** A record was found under another carrier: save it under that carrier (merging the old entry) and switch the screen */
  const switchCarrier = useCallback(
    (parcel: SavedParcel, carrierId: string) => {
      const id = parcelId(carrierId, parcel.invoice);
      upsert({ id, carrierId, invoice: parcel.invoice, nickname: parcel.nickname, carrierGuessed: false });
      history.replaceState({ tab: route.tab, detail: id }, '');
      setRoute({ tab: route.tab, detail: id });
    },
    [upsert, route.tab],
  );

  const closeDetail = useCallback(() => {
    if (readRoute(history.state).detail) history.back();
    else setRoute((r) => ({ tab: r.tab }));
  }, []);

  /**
   * Back events from the Toss navigation bar / Android back key.
   * The default closes the mini-app, so we handle it ourselves:
   * - On the detail screen, go back to the previous tab
   * - On a first-level tab, close the mini-app (an Apps in Toss review requirement)
   * Subscribe once for the app lifetime and read the current screen from a ref.
   */
  const detailOpen = useRef(false);
  useEffect(() => {
    detailOpen.current = Boolean(route.detail);
  }, [route.detail]);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = graniteEvent.addEventListener('backEvent', {
        onEvent: () => {
          if (detailOpen.current) closeDetail();
          else void closeView();
        },
        onError: (error) => console.error('backEvent 처리 중 오류', error),
      });
    } catch (error) {
      console.error('backEvent 구독 실패', error);
    }
    return () => unsubscribe?.();
  }, [closeDetail]);

  /** Saves the found tracking numbers; opens the detail screen if there is only one */
  const registerFound = useCallback(
    (list: FoundInvoice[]) => {
      setFound(null);
      logEvent('clipboard_register', { count: list.length });
      const items = list.flatMap((f) =>
        f.carrier
          ? [{ id: parcelId(f.carrier.id, f.invoice), carrierId: f.carrier.id, invoice: f.invoice, carrierGuessed: !f.carrierFromText }]
          : [],
      );
      // Insert from the end so the list keeps the order they were found in
      [...items].reverse().forEach((it) => upsert(it));
      void haptic('success');
      if (items.length === 1) {
        openDetail(items[0].id);
      } else {
        changeTab('home');
        openToast(`택배 ${items.length}개를 등록했어요`);
        void refreshMany(items);
      }
    },
    [upsert, openDetail, changeTab, openToast, refreshMany],
  );

  const pickCarrier = useCallback(
    (invoice: string) => {
      setFound(null);
      logEvent('clipboard_pick_carrier');
      setPrefill(invoice);
      setSearchKey((k) => k + 1); // Re-render with the new value even if the Search tab is already open
      changeTab('search');
    },
    [changeTab],
  );

  const enableClipboard = useCallback(async () => {
    const ok = await clipboard.enable();
    openToast(
      ok ? '켜졌어요. 복사한 뒤 미니앱을 다시 열면 찾아드려요' : '클립보드 권한을 허용하면 쓸 수 있어요',
    );
  }, [clipboard, openToast]);

  const sheet = (
    <FoundInvoiceSheet found={found} onClose={() => setFound(null)} onRegister={registerFound} onPickCarrier={pickCarrier} />
  );

  if (route.detail) {
    const parcel = parcels.find((p) => p.id === route.detail);
    if (parcel)
      return (
        <>
          <BackButton onBack={closeDetail} />
          <DetailScreen key={parcel.id} parcel={parcel} store={store} onClose={closeDetail} onCarrierFound={switchCarrier} />
          {sheet}
        </>
      );
    if (!loaded) return null;
    // If the parcel was deleted, fall back to the tab screen
  }

  const activeCount = parcels.filter((p) => p.lastStatus !== 'delivered').length;

  return (
    <>
      {route.tab === 'home' && (
        <HomeTab
          parcels={parcels}
          loaded={loaded}
          refreshing={refreshing}
          checkedAt={checkedAt}
          onRefresh={refreshActiveManual}
          onOpen={openDetail}
          onGoSearch={() => changeTab('search')}
          clipboard={clipboard}
          onEnableClipboard={enableClipboard}
        />
      )}
      {route.tab === 'search' && (
        <SearchTab
          key={searchKey}
          store={store}
          onOpen={openDetail}
          onFoundMany={setFound}
          prefill={prefill}
          onPrefillUsed={clearPrefill}
          clipboard={clipboard}
          onEnableClipboard={enableClipboard}
        />
      )}
      {route.tab === 'history' && <HistoryTab parcels={parcels} loaded={loaded} onOpen={openDetail} />}
      <TabBar active={route.tab} onChange={changeTab} activeCount={activeCount} />
      {sheet}
    </>
  );
}
